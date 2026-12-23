-- ملاحظات وتقييمات المستخدمين من داخل التطبيق.
-- نفّذ هذا الملف في Supabase SQL Editor، ثم أعد نشر track-event و admin-api.

create table if not exists public.app_feedback (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  email text not null default '',
  kind text not null check (kind in ('note','rating')),
  rating smallint check (rating between 1 and 5),
  message text not null default '' check (char_length(message) <= 1000),
  platform text not null check (platform in ('android','windows','other')),
  version text not null default 'unknown',
  created_at timestamptz not null default now()
);

create index if not exists app_feedback_created_idx on public.app_feedback (created_at desc);
create index if not exists app_feedback_user_idx on public.app_feedback (user_id, kind, created_at desc);

alter table public.app_feedback enable row level security;
revoke all on public.app_feedback from anon, authenticated;
grant all on public.app_feedback to service_role;
grant usage, select on sequence public.app_feedback_id_seq to service_role;
