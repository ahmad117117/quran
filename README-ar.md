# رتل مع الاغا
تطبيق قرآن: تسميع بالمايك مع تنبيه فوري، واستماع لعدة قرّاء، وتحميل الأصوات للاستماع بدون نت.
النص: Tanzil · محرك التسميع: Tilawa · الصوت: alquran.cloud (islamic.network)

## كيف مبني الإعداد
- **GitHub** (مستودع خاص) بيبني التطبيق فقط (Actions) وبيحفظ الـ apk والـ exe بـ Releases (خاصة).
- **Render** (موقع Static مجاني) بيسحب آخر إصدار من GitHub وبينشر: صفحة التحميل + apk + exe + `android.json` / `windows.json`.
  فالمستخدم ما بيدخل على github.com أبداً، ومفروض يشتغل بسوريا بدون VPN (جرّب).
- التطبيق بيفحص `android.json` / `windows.json` من موقعك، وإذا في أحدث بيطلع شريط "حدّث".
- صفحة التحميل مفتوحة لجوجل (robots + sitemap + عنوان ووصف). الظهور بجوجل بياخد أيام/أسابيع، وبحث "رتل مع الاغا" رح يطلّعها، بس بحث عام متل "قرآن" لأ.
  للتسريع: Google Search Console ← Add property ← URL prefix ← رابط موقعك ← Request indexing.

## الإعداد (مرة وحدة)

### 1) توكن للقراءة من GitHub (Render بيحتاجو عشان المستودع خاص)
GitHub ← صورتك ← Settings ← Developer settings ← Personal access tokens ← **Fine-grained tokens** ← Generate new token:
- Repository access: **Only select repositories** ← `quran`
- Permissions ← Repository permissions ← **Contents: Read-only**
- انسخ التوكن (بيظهر مرة وحدة).

### 2) موقع Render
1. سجّل بـ render.com (بحساب GitHub أسهل).
2. **New + ← Static Site** ← وصّل مستودع `quran` (لازم تسمح لـ Render بالوصول للمستودع).
3. الإعدادات:
   - Name: اسم بتختارو، مثلاً `rattil-alagha` ← رابطك `https://rattil-alagha.onrender.com` (إذا الاسم مأخوذ بيضيف أرقام، فشوف الرابط الفعلي بأعلى الصفحة)
   - Build Command: `node scripts/render-build.mjs`
   - Publish Directory: `public`
   - **Auto-Deploy: No**
4. Environment ← Add:
   - `GH_TOKEN` = التوكن من خطوة 1
   - `SITE_URL` = رابط موقعك (بدون `/` بالآخر)
5. Settings ← **Deploy Hook** ← انسخ الرابط.

### 3) أسرار GitHub
مستودعك ← Settings ← Secrets and variables ← Actions ← New repository secret:
| الاسم | القيمة |
|---|---|
| `KEYSTORE_B64`, `KEYSTORE_PASS` | موجودين من قبل (ما تلمسهم) |
| `SITE_URL` | نفس رابط Render |
| `RENDER_DEPLOY_HOOK` | رابط Deploy Hook من Render |

⚠ احفظ ملف keystore_b64.txt والباسوورد بمكان آمن. إذا ضاعوا ما بتقدر تحدّث التطبيق إلا بحذفه وتنزيله من جديد.

### 4) ارفع المشروع وشغّل البناء
- ارفع محتويات المجلد على GitHub (مع مجلد `.github`).
- تبويب Actions ← **build** ← Run workflow. لما يخلص، آخر خطوة (publish) بتخلّي Render ينشر.
- افتح رابط موقعك **بدون VPN** وجرّب تنزّل.

### 5) خلّي المستودع خاص (آخر شي، بعد ما تتأكد إنو كل شي شغّال)
Settings ← General ← Danger Zone ← Change visibility ← Private.
وتأكد إنو GitHub Pages القديم (github.io) انطفى: Settings ← Pages.

## ملاحظات
- النسخ المثبّتة قبل هالتغيير كانت بتفحص GitHub، فما رح يطلعلها شريط التحديث: نزّل النسخة الجديدة مرة وحدة من الرابط الجديد.
- Actions بالمستودع الخاص: 2000 دقيقة/شهر مجاناً (ويندوز بيحسب بالضعف).
- دخول جوجل: تأكد إنو Supabase ← Authentication ← URL Configuration ← Redirect URLs فيها
  `com.tasmee.quran://auth` و `http://127.0.0.1:53682/cb`
- الاسم الظاهر بكل مكان = **رتل مع الاغا**. المعرّفات التقنية (`com.tasmee.quran`، اسم المفتاح `rattil`، أسماء الملفات) تركتها: تغيير `appId` بيخلّي أندرويد يعتبره تطبيق ثاني فما بينزل التحديث فوق القديم.

## لوحة الإدارة وإحصائيات الموقع (إضافة 14-12-2026)

أضيفت صفحة إدارة للموقع، لكن بيانات الإدارة لا تُقرأ مباشرة من المتصفح:
- يسمح الخادم فقط للبريدين `shrktalagha1@gmail.com` و`ahmad117ndnd@gmail.com`.
- قائمة الحسابات تعرض البريد وتاريخ التسجيل وآخر دخول والحالة. لا توجد طريقة لعرض كلمات المرور الأصلية؛ Supabase لا يعيدها لأنها مخزنة كقيم تحقق (hash). يوجد زر لإرسال رابط إعادة تعيين كلمة المرور.
- يمكن تعطيل الحساب أو إعادة تفعيله. حسابا الإدارة محميان من التعطيل من هذه اللوحة.
- الإحصائيات تعرض زيارات مسجلة ونقرات بدء التنزيل بحسب المنصة والإصدار. هذه ليست إثباتاً أن ملف APK/EXE ثُبّت فعلياً؛ الصفحة الثابتة تستطيع عدّ طلب/نقرة التنزيل، لا تأكيد اكتمال التثبيت.
- الزيارات الفريدة محسوبة مرة واحدة لكل معرّف متصفح في اليوم. لا تُجمع عناوين IP أو البريد الإلكتروني لأغراض التحليلات.
- الإحصائيات تبدأ بعد نشر الإضافة، ولا تستعيد الزيارات والتنزيلات التاريخية.

### تفعيل لوحة الإدارة

1. افتح Supabase SQL Editor ونفّذ الملف:
   `supabase/migrations/202612140001_admin_analytics.sql`
2. ثبّت Supabase CLI وسجّل الدخول واربط المشروع:
   `supabase link --project-ref rqfuaocvbvvmvfevegbp`
3. اضبط أسرار Edge Functions في بيئة Supabase، ولا تضع مفتاح الخدمة في أي ملف من ملفات الواجهة:
   `supabase secrets set SUPABASE_URL=https://rqfuaocvbvvmvfevegbp.supabase.co SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_KEY SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY SITE_ORIGIN=https://YOUR-SITE.onrender.com`
4. انشر الوظائف:
   `supabase functions deploy admin-api`
   `supabase functions deploy track-event --no-verify-jwt`
5. تأكد أن الحسابين الإداريين موجودان في Supabase Auth، وأن كلمة مرور لكل حساب مضبوطة، ثم انشر الموقع من Render كالمعتاد.

**مهم:** لا ترسل `SUPABASE_SERVICE_ROLE_KEY` لأحد ولا تضعه في GitHub أو في `src/config.js`. إذا سبق نشره علناً، دوّره فوراً من إعدادات Supabase.

### ملاحظات المراجعة الأمنية

- عولج تحقق بادئة عنوان نافذة Electron ليطابق مخطط التطبيق ومضيفه بدقة، كما قُيّد عنوان تسجيل الدخول الخارجي بمضيف Supabase المتوقع.
- أضيف تحقق من Origin إلى نقطة استقبال رد تسجيل الدخول المحلية في Electron.
- مفتاح Supabase publishable الموجود في التطبيق ليس مفتاح خدمة سرياً، لكن أمان البيانات يعتمد أيضاً على سياسات RLS وإعدادات Auth في مشروع Supabase.
- لا يحتوي هذا المستودع على إعدادات قاعدة بيانات Supabase أو سياسات RLS أو سجلات Edge Functions المنشورة؛ لذلك لا يمكن الجزم بخلو المشروع الخلفي من الثغرات قبل فحصها من لوحة Supabase.
- تخزين جلسة الدخول في localStorage يعني أن أي XSS مستقبلي قد يعرّض الجلسة للخطر؛ حافظ على تجنب إدخال HTML غير موثوق، وراجع سياسات الجلسات وMFA للحسابات الإدارية.
- الإحصائيات العامة قابلة لمحاولات الإغراق؛ راقب الاستخدام، وفعّل حدود المعدل/حماية إضافية إذا زاد الترافيك.
