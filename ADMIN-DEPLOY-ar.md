# تفعيل لوحة الإدارة داخل التطبيق

1. ارفع مجلد المشروع بعد التعديلات إلى GitHub.
2. في Supabase SQL Editor: إذا لم تكن قد نفّذت ترحيل الإحصائيات القديمة، نفّذ أولاً `supabase/migrations/202612140001_admin_analytics.sql` لإنشاء سجلات زيارات الموقع.
3. نفّذ بعدها `supabase/migrations/202612150001_app_analytics.sql` لإنشاء سجلات فتح التطبيق وتسجيل الخروج والإغلاق.
4. تحقق من Edge Function secrets: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SITE_ORIGIN`. قيمة `SITE_ORIGIN` هي `https://app.rattil-alagha.workers.dev` (الموقع الرسمي والوحيد). لا تضع مفتاح الخدمة داخل الكود أو GitHub أو ملفات التطبيق.
5. انشر الوظيفتين بالأوامر:
   - `supabase functions deploy admin-api`
   - `supabase functions deploy track-event --no-verify-jwt`
6. ارفع الملفات إلى GitHub، وانتظر نجاح GitHub Actions ثم Render deploy. نزّل EXE/APK الجديد وسجّل الدخول بالحساب الإداري.
7. افتح القائمة داخل التطبيق: يجب أن يظهر «لوحة الإدارة». إذا ظهر خطأ Origin، تأكد أن التطبيق يستخدم origin `app://quran` على Windows و`https://localhost` على Android، وأن النسخة المنشورة من الدوال هي الجديدة.

## ما تعنيه الأرقام
- إجمالي الحسابات مأخوذ من Supabase Auth، ويشمل الحسابات المعطّلة.
- تسجيل الخروج = ضغط المستخدم على زر تسجيل الخروج.
- إغلاق التطبيق = إشارة إغلاق طبيعية قد لا تصل عند الإغلاق القسري أو انقطاع الجهاز.
- زيارات الموقع ونقرات التنزيل لا تعني تثبيت ملف APK/EXE فعلياً.
- كل الأحداث تبدأ بعد تفعيل هذا التحديث؛ لا توجد بيانات تاريخية للأحداث التي لم تكن تُسجّل.
