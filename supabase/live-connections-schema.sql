-- TradeBridge: provider connection registry (metadata only)
-- This does NOT connect an exchange/broker or enable real-money orders.
-- Never store API secrets, access tokens, refresh tokens, passwords, or service-role keys in this table.

create table if not exists public.tb_provider_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('luno', 'interactive_brokers')),
  account_label text,
  status text not null default 'pending'
    check (status in ('pending', 'connected', 'revoked', 'error')),
  approved_integration boolean not null default false,
  granted_scopes text[] not null default '{}',
  connected_at timestamptz,
  revoked_at timestamptz,
  last_checked_at timestamptz,
  last_error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider)
);

alter table public.tb_provider_connections enable row level security;

drop policy if exists "Users can view their own provider connections"
  on public.tb_provider_connections;
create policy "Users can view their own provider connections"
  on public.tb_provider_connections
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users can create their own provider connection requests"
  on public.tb_provider_connections;
create policy "Users can create their own provider connection requests"
  on public.tb_provider_connections
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and status = 'pending'
    and approved_integration = false
    and cardinality(granted_scopes) = 0
  );

-- Customers cannot mark an integration connected, approve it, or grant scopes.
-- Provider connection status changes must be performed by trusted server-side code
-- only after the provider's approved OAuth/onboarding flow has been implemented.
drop policy if exists "Users cannot update provider connection status"
  on public.tb_provider_connections;
drop policy if exists "Users cannot delete provider connections"
  on public.tb_provider_connections;

revoke all on public.tb_provider_connections from anon;
grant select, insert on public.tb_provider_connections to authenticated;
