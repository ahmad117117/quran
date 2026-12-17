name: build
on:
  push:
    paths-ignore:
      - "docs/**"
  workflow_dispatch:
env:
  BUILD_BASE: "78"   # رقم آخر تشغيل قديم؛ رقم الإصدار = رقم التشغيل - هالرقم (فأول إصدار جديد = 1)
jobs:
  apk:
    runs-on: ubuntu-latest
    permissions:
      contents: write   # عشان ينشر الإصدار (Release) تلقائياً
    steps:
      - name: رقم الإصدار
        shell: bash
        run: echo "BUILD_NUMBER=$(( ${{ github.run_number }} - BUILD_BASE ))" >> "$GITHUB_ENV"
      - name: تأكد من مفتاح التوقيع
        env: { KS: "${{ secrets.KEYSTORE_B64 }}", PW: "${{ secrets.KEYSTORE_PASS }}" }
        run: |
          if [ -z "$KS" ] || [ -z "$PW" ]; then
            echo "::error::ناقص KEYSTORE_B64 أو KEYSTORE_PASS: ضيفهم من Settings > Secrets and variables > Actions"
            exit 1
          fi
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - uses: actions/setup-java@v4
        with: { distribution: temurin, java-version: 21 }
      - run: npm install
      - run: node scripts/build.mjs
        env: { TIER: lite, DL_BASE: "${{ secrets.SITE_URL }}" }
      - run: npx cap add android && node scripts/android-perms.mjs && npx cap sync android
      - run: chmod +x gradlew && ./gradlew assembleRelease
        working-directory: android
      - name: توقيع الـ APK بالمفتاح الثابت
        env: { KS: "${{ secrets.KEYSTORE_B64 }}", PW: "${{ secrets.KEYSTORE_PASS }}" }
        run: |
          echo "$KS" | base64 -d > "$RUNNER_TEMP/release.keystore"
          BT=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
          UNSIGNED=android/app/build/outputs/apk/release/app-release-unsigned.apk
          "$BT/zipalign" -p -f 4 "$UNSIGNED" aligned.apk
          "$BT/apksigner" sign --ks "$RUNNER_TEMP/release.keystore" --ks-key-alias rattil \
            --ks-pass env:PW --key-pass env:PW --out rattil.apk aligned.apk
          "$BT/apksigner" verify rattil.apk
      - uses: actions/upload-artifact@v4
        continue-on-error: true # مساحة الـ Artifacts اختيارية؛ لا توقف نشر الإصدار إذا امتلأت الحصة
        with:
          name: apk
          path: rattil.apk
      - uses: softprops/action-gh-release@v2
        with:
          repository: ahmad117117/ahmad117117.github.io   # مستودع التحميلات العام
          token: ${{ secrets.DOWNLOADS_TOKEN }}
          tag_name: build-${{ env.BUILD_NUMBER }}
          name: "رتل مع الاغا - إصدار ${{ env.BUILD_NUMBER }}"
          files: rattil.apk
          make_latest: true
  windows:
    needs: apk            # ننتظر الأندرويد عشان ينفتح الإصدار أول، وبعدين نضيف ملف الويندوز عليه
    runs-on: windows-latest
    permissions:
      contents: write
    steps:
      - name: رقم الإصدار
        shell: bash
        run: echo "BUILD_NUMBER=$(( ${{ github.run_number }} - BUILD_BASE ))" >> "$GITHUB_ENV"   # عشان تطبيق اللابتوب يعرف رقم إصداره ويفحص التحديث
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - run: npm install
      - run: node scripts/build.mjs
        env: { TIER: full, DL_BASE: "${{ secrets.SITE_URL }}" }
      - run: npm run win
      - uses: actions/upload-artifact@v4
        continue-on-error: true # نفس الشي لنسخة ويندوز
        with:
          name: windows-exe
          path: dist/Rattil-Al-Agha.exe
      - uses: softprops/action-gh-release@v2
        with:
          repository: ahmad117117/ahmad117117.github.io
          token: ${{ secrets.DOWNLOADS_TOKEN }}
          tag_name: build-${{ env.BUILD_NUMBER }}
          files: dist/Rattil-Al-Agha.exe
  publish:
    # بعد ما ينتهي البناء: بنبني صفحة التحميل + android.json/windows.json وبننشرهم على GitHub Pages (مجاناً)
    needs: [apk, windows]
    if: ${{ always() && needs.apk.result == 'success' && needs.windows.result == 'success' }}
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - name: بناء ملفات الموقع
        env: { GH_TOKEN: "${{ secrets.DOWNLOADS_TOKEN }}", SITE_URL: "${{ secrets.SITE_URL }}" }
        run: node scripts/site-build.mjs
      - name: نشر الموقع
        env: { GH_TOKEN: "${{ secrets.DOWNLOADS_TOKEN }}" }
        run: |
          if [ -z "$GH_TOKEN" ]; then echo "::error::ناقص DOWNLOADS_TOKEN"; exit 1; fi
          git clone --depth 1 "https://x-access-token:${GH_TOKEN}@github.com/ahmad117117/ahmad117117.github.io.git" site
          find site -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
          cp -r public/. site/
          touch site/.nojekyll
          cd site
          git config user.name "build-bot"
          git config user.email "build-bot@users.noreply.github.com"
          git add -A
          if git diff --cached --quiet; then echo "ما في تغيير بالموقع"; exit 0; fi
          git commit -m "site: build ${{ github.run_number }}"
          git push
