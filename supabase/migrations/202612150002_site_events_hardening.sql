-- تحصين إضافي: نمنع تضخيم إحصائيات التحميل بإرسال download_click آلاف المرات من نفس الجهاز.
-- نفّذ هذا الملف في Supabase SQL Editor (لا حاجة لإعادة نشر أي دالة).

create unique index if not exists site_events_unique_daily_download
  on public.site_events (visitor_key, event_day)
  where event_type = 'download_click';
