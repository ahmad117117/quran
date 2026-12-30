// بيضيف المحرك الأصلي لمشروع أندرويد المولّد (بينادى من android-perms.mjs)
import { copyFile, readFile, writeFile } from "node:fs/promises";

const dir = "android/app/src/main/java/com/tasmee/quran";
await copyFile("native/android/NativeOrtPlugin.java", `${dir}/NativeOrtPlugin.java`);
await writeFile(`${dir}/MainActivity.java`, `package com.tasmee.quran;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NativeOrtPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
`);
const file = "android/app/build.gradle";
let g = await readFile(file, "utf8");
if (!g.includes("onnxruntime-android")) {
  g = g.replace(/^dependencies \{/m, `dependencies {\n    implementation 'com.microsoft.onnxruntime:onnxruntime-android:1.27.0'`)
    // بس معالجات الجوالات، حتى ما يكبر الـ APK
    .replace(/defaultConfig \{/, `defaultConfig {\n        ndk { abiFilters 'arm64-v8a', 'armeabi-v7a' }`);
  if (!g.includes("onnxruntime-android") || !g.includes("abiFilters")) throw new Error("ما انضاف المحرك الأصلي: تغيّر build.gradle");
  await writeFile(file, g);
}
console.log("المحرك الأصلي ✔");
