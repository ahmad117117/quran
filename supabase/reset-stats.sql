-- تصفير إحصائيات رتل مع الآغا (شغّله في Supabase SQL Editor)
-- الخطوة 1: شوف الأرقام الحالية وسجّلها قبل الحذف.
select 'app_events' as source, event_type, count(*) as total, count(distinct user_id) as unique_users
from public.app_events group by event_type
union all
select 'site_events', event_type, count(*), count(distinct visitor_key)
from public.site_events group by event_type
order by 1, 2;

-- الخطوة 2: التصفير. بيحذف سجل الأحداث فقط، الحسابات (auth.users) ما بتتأثر. ما في رجعة.
-- شيل التعليق (--) عن السطر اللي تحت لما تكون جاهز.
-- truncate table public.app_events, public.site_events restart identity;
