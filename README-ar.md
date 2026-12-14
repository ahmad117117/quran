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
