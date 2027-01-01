// نسخة تجربة ويندوز: اسم ومعرّف منفصلين (حتى ما تمسح النسخة المنصّبة ولا بياناتها)، وبدون تحديث تلقائي
import { readFile, writeFile } from "node:fs/promises";

const name = "رتل تجربة 3";
const pkg = JSON.parse(await readFile("package.json", "utf8"));
pkg.name = "quran-tasmee-test3";
pkg.productName = name;
pkg.version = "1.3.60000";   // أعلى من أي إصدار منشور (ويندوز ما بيقبل رقم فوق 65535)
pkg.build.appId = "com.tasmee.quran.test3";
pkg.build.productName = name;
pkg.build.win.artifactName = "Rattil-Test3-diag.exe";
pkg.build.nsis.shortcutName = name;
await writeFile("package.json", JSON.stringify(pkg, null, 2));

let main = await readFile("electron/main.cjs", "utf8");
const swap = (from, to) => { if (!main.includes(from)) throw new Error(`ما لقيت: ${from}`); main = main.replace(from, to); };
swap('app.setAppUserModelId("com.tasmee.quran")', 'app.setAppUserModelId("com.tasmee.quran.test3")');
swap("if (app.isPackaged) {", "if (false) { // نسخة تجربة: بدون تحديث تلقائي");
await writeFile("electron/main.cjs", main);
