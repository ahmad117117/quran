// كاشف التشكيل تبع المحرك + مراجعة تانية لكل خطأ (double-check.js).
// createTilawa ما بيعطينا النموذج المحمّل (tilawa.model معلومات بس)، فالبناء بيحوّل استيراد web.js لهالملف.
import { createWordVerifier as create } from "../node_modules/@tilawa/core/dist/runtime/word-verifier.js";
import { withDoubleCheck } from "./double-check.js";

export const createWordVerifier = (spec, backend) => withDoubleCheck(create(spec, backend));
