
-- AI conversation history (optional persistence for authenticated users)
create table if not exists public.tb_ai_messages(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,role text not null check(role in('user','assistant')),content text not null,created_at timestamptz not null default now());
create index if not exists tb_ai_messages_user_created_idx on public.tb_ai_messages(user_id,created_at desc);
alter table public.tb_ai_messages enable row level security;
drop policy if exists tb_ai_messages_own on public.tb_ai_messages;
create policy tb_ai_messages_own on public.tb_ai_messages for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
grant select,insert,delete on public.tb_ai_messages to authenticated;
