-- TRADEBRIDGE SAAS DATABASE — run this ONE file in Garage Operations Supabase SQL Editor.
-- Safe to run again. Uses tb_ prefixes and does not modify Garage Operations tables.
create extension if not exists pgcrypto;

-- Customer profile and private workspace
create table if not exists public.tb_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.tb_workspaces (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 name text not null default 'My TradeBridge workspace',
 slug text unique,
 created_at timestamptz not null default now()
);
create table if not exists public.tb_workspace_members (
 workspace_id uuid not null references public.tb_workspaces(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null default 'owner' check(role in ('owner','admin','developer','viewer')),
 created_at timestamptz not null default now(),
 primary key(workspace_id,user_id)
);

-- Subscription catalogue and customer subscription records.
-- Plans are seeded as catalogue data; connect a payment provider before charging customers.
create table if not exists public.tb_plans (
 code text primary key,
 name text not null,
 monthly_price numeric(12,2) not null default 0 check(monthly_price>=0),
 annual_price numeric(12,2) not null default 0 check(annual_price>=0),
 currency text not null default 'USD',
 monthly_api_limit integer not null default 1000,
 features jsonb not null default '{}'::jsonb,
 active boolean not null default true
);
insert into public.tb_plans(code,name,monthly_price,annual_price,monthly_api_limit,features) values
 ('free','Free',0,0,1000,'{"paper_trading":true,"ai_assistant":true,"market_data":true}'::jsonb),
 ('starter','Starter',19,190,10000,'{"paper_trading":true,"ai_assistant":true,"market_data":true,"api_access":true}'::jsonb),
 ('professional','Professional',79,790,100000,'{"paper_trading":true,"ai_assistant":true,"market_data":true,"api_access":true,"team_members":5}'::jsonb),
 ('enterprise','Enterprise',0,0,1000000,'{"paper_trading":true,"ai_assistant":true,"market_data":true,"api_access":true,"custom_limits":true}'::jsonb)
on conflict(code) do nothing;

create table if not exists public.tb_subscriptions (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.tb_workspaces(id) on delete cascade,
 plan_code text not null references public.tb_plans(code),
 status text not null default 'trialing' check(status in ('trialing','active','past_due','cancelled','incomplete')),
 billing_interval text not null default 'month' check(billing_interval in ('month','year')),
 provider text,
 provider_customer_id text,
 provider_subscription_id text unique,
 current_period_start timestamptz,
 current_period_end timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.tb_billing_events (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid references public.tb_workspaces(id) on delete set null,
 provider text not null,
 provider_event_id text unique,
 event_type text not null,
 payload jsonb not null default '{}'::jsonb,
 processed_at timestamptz,
 created_at timestamptz not null default now()
);

-- Core product data
create table if not exists public.tb_watchlists (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 name text not null default 'My watchlist', created_at timestamptz not null default now()
);
create table if not exists public.tb_watchlist_assets (
 id uuid primary key default gen_random_uuid(), watchlist_id uuid not null references public.tb_watchlists(id) on delete cascade,
 symbol text not null, asset_class text not null check(asset_class in('crypto','equity')),
 created_at timestamptz not null default now(), unique(watchlist_id,symbol,asset_class)
);
create table if not exists public.tb_paper_portfolios (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 name text not null default 'Practice portfolio', currency text not null default 'USD',
 starting_cash numeric(20,8) not null default 100000 check(starting_cash>=0), created_at timestamptz not null default now()
);
create table if not exists public.tb_paper_orders (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 portfolio_id uuid not null references public.tb_paper_portfolios(id) on delete cascade,
 symbol text not null, asset_class text not null check(asset_class in('crypto','equity')),
 side text not null check(side in('buy','sell')), order_type text not null default 'market' check(order_type in('market','limit')),
 quantity numeric(28,10) not null check(quantity>0), requested_price numeric(20,8),
 status text not null default 'simulated' check(status in('simulated','cancelled')), created_at timestamptz not null default now()
);
create table if not exists public.tb_api_usage (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 endpoint text not null, http_status integer, request_units integer not null default 1 check(request_units>0),
 created_at timestamptz not null default now()
);
create table if not exists public.tb_ai_messages (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check(role in('user','assistant')), content text not null, created_at timestamptz not null default now()
);

create index if not exists tb_watchlists_user_idx on public.tb_watchlists(user_id);
create index if not exists tb_portfolios_user_idx on public.tb_paper_portfolios(user_id);
create index if not exists tb_orders_user_created_idx on public.tb_paper_orders(user_id,created_at desc);
create index if not exists tb_api_usage_user_created_idx on public.tb_api_usage(user_id,created_at desc);
create index if not exists tb_ai_messages_user_created_idx on public.tb_ai_messages(user_id,created_at desc);
create index if not exists tb_workspace_members_user_idx on public.tb_workspace_members(user_id);
create index if not exists tb_subscriptions_workspace_idx on public.tb_subscriptions(workspace_id);

-- Create a private workspace, profile and Free subscription for every new auth account.
create or replace function public.tb_handle_new_user()
returns trigger language plpgsql security definer set search_path=public
as $$
declare new_workspace_id uuid;
begin
 insert into public.tb_profiles(user_id,display_name)
 values(new.id,coalesce(new.raw_user_meta_data->>'full_name',split_part(new.email,'@',1)))
 on conflict(user_id) do nothing;
 insert into public.tb_workspaces(owner_id,name)
 values(new.id,coalesce(nullif(new.raw_user_meta_data->>'full_name',''),'My') || ' TradeBridge workspace')
 returning id into new_workspace_id;
 insert into public.tb_workspace_members(workspace_id,user_id,role) values(new_workspace_id,new.id,'owner')
 on conflict do nothing;
 insert into public.tb_subscriptions(workspace_id,plan_code,status)
 values(new_workspace_id,'free','active');
 insert into public.tb_paper_portfolios(user_id,name,starting_cash)
 values(new.id,'Practice portfolio',100000);
 return new;
end;
$$;
drop trigger if exists tb_on_auth_user_created on auth.users;
create trigger tb_on_auth_user_created after insert on auth.users
for each row execute procedure public.tb_handle_new_user();

-- Enable RLS everywhere.
alter table public.tb_profiles enable row level security;
alter table public.tb_workspaces enable row level security;
alter table public.tb_workspace_members enable row level security;
alter table public.tb_plans enable row level security;
alter table public.tb_subscriptions enable row level security;
alter table public.tb_billing_events enable row level security;
alter table public.tb_watchlists enable row level security;
alter table public.tb_watchlist_assets enable row level security;
alter table public.tb_paper_portfolios enable row level security;
alter table public.tb_paper_orders enable row level security;
alter table public.tb_api_usage enable row level security;
alter table public.tb_ai_messages enable row level security;

-- Idempotent customer isolation policies.
drop policy if exists tb_profiles_select_own on public.tb_profiles;
create policy tb_profiles_select_own on public.tb_profiles for select to authenticated using(user_id=auth.uid());
drop policy if exists tb_profiles_insert_own on public.tb_profiles;
create policy tb_profiles_insert_own on public.tb_profiles for insert to authenticated with check(user_id=auth.uid());
drop policy if exists tb_profiles_update_own on public.tb_profiles;
create policy tb_profiles_update_own on public.tb_profiles for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());

drop policy if exists tb_workspaces_member_access on public.tb_workspaces;
create policy tb_workspaces_member_access on public.tb_workspaces for select to authenticated using(exists(select 1 from public.tb_workspace_members m where m.workspace_id=id and m.user_id=auth.uid()));
drop policy if exists tb_workspace_members_self_read on public.tb_workspace_members;
create policy tb_workspace_members_self_read on public.tb_workspace_members for select to authenticated using(user_id=auth.uid());
drop policy if exists tb_plans_public_read on public.tb_plans;
create policy tb_plans_public_read on public.tb_plans for select to authenticated using(active=true);
drop policy if exists tb_subscriptions_member_read on public.tb_subscriptions;
create policy tb_subscriptions_member_read on public.tb_subscriptions for select to authenticated using(exists(select 1 from public.tb_workspace_members m where m.workspace_id=tb_subscriptions.workspace_id and m.user_id=auth.uid()));
drop policy if exists tb_billing_events_member_read on public.tb_billing_events;
create policy tb_billing_events_member_read on public.tb_billing_events for select to authenticated using(exists(select 1 from public.tb_workspace_members m where m.workspace_id=tb_billing_events.workspace_id and m.user_id=auth.uid()));

drop policy if exists tb_watchlists_own on public.tb_watchlists;
create policy tb_watchlists_own on public.tb_watchlists for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
drop policy if exists tb_watchlist_assets_own on public.tb_watchlist_assets;
create policy tb_watchlist_assets_own on public.tb_watchlist_assets for all to authenticated using(exists(select 1 from public.tb_watchlists w where w.id=watchlist_id and w.user_id=auth.uid())) with check(exists(select 1 from public.tb_watchlists w where w.id=watchlist_id and w.user_id=auth.uid()));
drop policy if exists tb_portfolios_own on public.tb_paper_portfolios;
create policy tb_portfolios_own on public.tb_paper_portfolios for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
drop policy if exists tb_orders_own on public.tb_paper_orders;
create policy tb_orders_own on public.tb_paper_orders for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
drop policy if exists tb_api_usage_select_own on public.tb_api_usage;
create policy tb_api_usage_select_own on public.tb_api_usage for select to authenticated using(user_id=auth.uid());
drop policy if exists tb_ai_messages_own on public.tb_ai_messages;
create policy tb_ai_messages_own on public.tb_ai_messages for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());

grant usage on schema public to authenticated;
grant select,insert,update on public.tb_profiles to authenticated;
grant select on public.tb_workspaces,public.tb_workspace_members,public.tb_subscriptions,public.tb_billing_events,public.tb_plans to authenticated;
grant select,insert,update,delete on public.tb_watchlists,public.tb_watchlist_assets,public.tb_paper_portfolios,public.tb_paper_orders to authenticated;
grant select on public.tb_api_usage to authenticated;
grant select,insert,delete on public.tb_ai_messages to authenticated;
