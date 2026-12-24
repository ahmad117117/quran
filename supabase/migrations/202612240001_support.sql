create table if not exists public.support_messages (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null default '',
  from_admin boolean not null default false,
  body text not null check (char_length(body) between 1 and 1000),
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists support_user_idx on public.support_messages (user_id, created_at desc);
create table if not exists public.app_config (key text primary key, value bigint not null default 0);
alter table public.support_messages enable row level security;
alter table public.app_config enable row level security;
revoke all on public.support_messages, public.app_config from anon, authenticated;
grant all on public.support_messages, public.app_config to service_role;
grant usage, select on sequence public.support_messages_id_seq to service_role;
