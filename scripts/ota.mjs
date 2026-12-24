// بيضغط www ويوقّعه: ota.zip + ota.json
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import { sign } from "node:crypto";

const key = process.env.OTA_PRIVATE_KEY;
if (!key) { console.log("::warning::ما في OTA_PRIVATE_KEY، فما رح يطلع تحديث مباشر"); process.exit(0); }
const level = Number(/NATIVE_LEVEL = (\d+)/.exec(readFileSync("src/update.js", "utf8"))[1]);
rmSync("ota.zip", { force: true });
execSync("zip -qr ../ota.zip .", { cwd: "www" });
const zip = readFileSync("ota.zip");
const signature = sign("sha256", zip, key).toString("base64");
// لازم المفتاح السري يطابق العام اللي جوّا التطبيق، وإلا كل الأجهزة رح ترفض التحديث
const { publicKey } = JSON.parse(readFileSync("capacitor.config.json", "utf8")).plugins.LiveUpdate;
const pem = publicKey.replace(/(-----BEGIN PUBLIC KEY-----)(.*)(-----END PUBLIC KEY-----)/, "$1\n$2\n$3");
const { verify } = await import("node:crypto");
if (!verify("sha256", zip, pem, Buffer.from(signature, "base64"))) throw new Error("OTA_PRIVATE_KEY ما بيطابق المفتاح العام");
writeFileSync("ota.json", JSON.stringify({ build: Number(process.env.BUILD_NUMBER), native: level, signature }));
console.log("ota ✔");
