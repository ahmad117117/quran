-- لوحة إدارة رتّل مع الآغا وإحصائيات الموقع
-- شغّل هذا الملف في Supabase SQL Editor قبل نشر Edge Functions.

create table if not exists public.site_events (
  id bigint generated always as identity primary key,
  event_type text not null check (event_type in ('page_view', 'download_click')),
  platform text not null check (platform in ('android', 'windows', 'other')),
  version text not null default 'unknown',
  visitor_key text not null,
  event_day date not null default (now() at time zone 'utc')::date,
  created_at timestamptz not null default now()
);

create index if not exists site_events_created_at_idx
  on public.site_events (created_at desc);
create index if not exists site_events_type_version_idx
  on public.site_events (event_type, platform, version);

-- الزيارة الفريدة مرة واحدة لكل معرّف متصفح في اليوم؛ نقرات التنزيل تُسجّل كل مرة.
create unique index if not exists site_events_unique_daily_visit
  on public.site_events (visitor_key, event_day)
  where event_type = 'page_view';

alter table public.site_events enable row level security;
revoke all on public.site_events from anon, authenticated;
grant all on public.site_events to service_role;
grant usage, select on sequence public.site_events_id_seq to service_role;

create or replace view public.site_event_stats as
select
  event_type,
  platform,
  version,
  count(*)::bigint as total,
  max(created_at) as last_event_at
from public.site_events
group by event_type, platform, version;

revoke all on public.site_event_stats from anon, authenticated;
grant select on public.site_event_stats to service_role;
