-- أحداث استخدام التطبيق (داخل Windows / Android) مع ربط الحدث بالمستخدم من JWT على الخادم.
-- نفّذ هذا الملف في Supabase SQL Editor، ثم أعد نشر admin-api و track-event.

create table if not exists public.app_events (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  event_type text not null check (event_type in ('app_open','login_success','logout','app_exit','app_background')),
  platform text not null check (platform in ('android','windows','other')),
  version text not null default 'unknown',
  created_at timestamptz not null default now()
);

create index if not exists app_events_created_at_idx on public.app_events (created_at desc);
create index if not exists app_events_type_platform_idx on public.app_events (event_type, platform, version);
create index if not exists app_events_user_created_idx on public.app_events (user_id, created_at desc);

alter table public.app_events enable row level security;
revoke all on public.app_events from anon, authenticated;
grant all on public.app_events to service_role;
grant usage, select on sequence public.app_events_id_seq to service_role;

create or replace view public.app_event_stats as
select
  event_type,
  platform,
  version,
  count(*)::bigint as total,
  count(distinct user_id)::bigint as unique_users,
  max(created_at) as last_event_at
from public.app_events
group by event_type, platform, version;

revoke all on public.app_event_stats from anon, authenticated;
grant select on public.app_event_stats to service_role;

create or replace view public.app_event_summary as
select
  event_type,
  count(*)::bigint as total,
  count(distinct user_id)::bigint as unique_users,
  max(created_at) as last_event_at
from public.app_events
group by event_type;

revoke all on public.app_event_summary from anon, authenticated;
grant select on public.app_event_summary to service_role;
