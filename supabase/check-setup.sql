-- فحص جاهزية قاعدة البيانات للإحصائيات (للقراءة فقط، آمن). شغّله في Supabase SQL Editor.
-- كل الصفوف لازم تظهر present = true. إذا ظهر false نفّذ ملفات migrations بالترتيب:
-- 202612140001 ثم 202612150001 ثم 202612150002.
select 'app_events' as name, to_regclass('public.app_events') is not null as present
union all select 'site_events', to_regclass('public.site_events') is not null
union all select 'app_event_stats', to_regclass('public.app_event_stats') is not null
union all select 'app_event_summary', to_regclass('public.app_event_summary') is not null
union all select 'site_event_stats', to_regclass('public.site_event_stats') is not null;
