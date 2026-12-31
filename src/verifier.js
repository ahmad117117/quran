// مو مستعمل مع محرك 3.x: المحرك صار عندو نموذج تحقق خاص بيرجع يسمع كل كلمة من التسجيل قبل أي حكم.
// كاشف التشكيل تبع المحرك + مراجعة تانية لكل خطأ (double-check.js).
// createTilawa ما بيعطينا النموذج المحمّل (tilawa.model معلومات بس)، فالبناء بيحوّل استيراد web.js لهالملف.
import { createWordVerifier as create } from "../node_modules/@tilawa/core/dist/runtime/word-verifier.js";
import { withDoubleCheck } from "./double-check.js";

export const createWordVerifier = (spec, backend) => withDoubleCheck(create(spec, backend));
