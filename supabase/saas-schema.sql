-- TradeBridge SaaS foundation. Run after schema.sql in the existing Supabase project.
create table if not exists public.tb_subscriptions (
 user_id uuid primary key references auth.users(id) on delete cascade,
 stripe_customer_id text unique,
 stripe_subscription_id text unique,
 plan text not null default 'free' check(plan in ('free','starter','pro','premium')),
 status text not null default 'free' check(status in ('free','trialing','active','past_due','canceled','incomplete','unpaid')),
 current_period_end timestamptz,
 cancel_at_period_end boolean not null default false,
 updated_at timestamptz not null default now()
);
create table if not exists public.tb_billing_events (
 id text primary key,
 event_type text not null,
 processed_at timestamptz not null default now()
);
create table if not exists public.tb_support_tickets (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 subject text not null check(length(subject) between 4 and 140),
 message text not null check(length(message) between 10 and 5000),
 status text not null default 'open' check(status in ('open','in_progress','resolved','closed')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.tb_user_preferences (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text,
 timezone text not null default 'America/New_York',
 preferred_currency text not null default 'USD' check(preferred_currency in ('USD','EUR','GBP','CAD')),
 marketing_emails boolean not null default false,
 updated_at timestamptz not null default now()
);
alter table public.tb_subscriptions enable row level security;
alter table public.tb_billing_events enable row level security;
alter table public.tb_support_tickets enable row level security;
alter table public.tb_user_preferences enable row level security;
drop policy if exists tb_subscriptions_read_own on public.tb_subscriptions;
create policy tb_subscriptions_read_own on public.tb_subscriptions for select to authenticated using(user_id=auth.uid());
drop policy if exists tb_support_tickets_own on public.tb_support_tickets;
drop policy if exists tb_support_tickets_read_own on public.tb_support_tickets;
drop policy if exists tb_support_tickets_insert_own on public.tb_support_tickets;
create policy tb_support_tickets_read_own on public.tb_support_tickets for select to authenticated using(user_id=auth.uid());
create policy tb_support_tickets_insert_own on public.tb_support_tickets for insert to authenticated with check(user_id=auth.uid());
drop policy if exists tb_preferences_own on public.tb_user_preferences;
create policy tb_preferences_own on public.tb_user_preferences for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
revoke all on public.tb_billing_events from anon, authenticated;
grant select on public.tb_subscriptions to authenticated;
grant select,insert on public.tb_support_tickets to authenticated;\ngrant select,insert,update on public.tb_user_preferences to authenticated;
-- Subscription writes are server-only via the Stripe webhook using the service role.
