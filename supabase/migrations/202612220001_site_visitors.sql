create or replace view public.site_visitors as
select count(distinct visitor_key)::bigint as total
from public.site_events
where event_type = 'page_view';

revoke all on public.site_visitors from anon, authenticated;
grant select on public.site_visitors to service_role;
