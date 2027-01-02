// قرارات الرجوع للإعادة (منطق صافي، بدون DOM، ليكون قابل للفحص)
export const isBehind = (prev, w) => !!prev && !!w && prev.surah === w.surah &&
  (w.ayah < prev.ayah || (w.ayah === prev.ayah && w.word < prev.word - 1));
// أبعد مكان وصلو القارئ. الرجوع لمكان سبق وقرأه مو نطّ، فالنطّ بينقاس من هون مو من مكان المؤشر.
// (قبل: إذا المحرك رجّع المؤشر لأول السورة، أو القارئ عاد آية وكمّل من محلو، كانت تطلع «نطّيت» ويعلق)
export const frontier = (reached, far) => reached && far && far.surah === reached.surah &&
  (far.ayah > reached.ayah || (far.ayah === reached.ayah && far.word > reached.word)) ? far : reached;
// قراءتين متتابعتين: نفس الآية لقدّام، أو أول الآية اللي بعدها (للآيات القصيرة)
export const isCoherent = (c, w) => !!c && c.surah === w.surah &&
  ((w.ayah === c.ayah && w.word >= c.word && w.word - c.word <= 4) || (w.ayah === c.ayah + 1 && w.word <= 2));

// المحرك ممكن يعلّم كلمات لسا ما وصلها القارئ (خصوصاً وقت الإعادة). ما منعلن خطأ قبل ما يعدّي القارئ الكلمة:
// now = اعرضه، hold = استنى ليوصلها، drop = القارئ عم يعيد، فالحكم على كلمة قدّامه مو صحيح.
export const gate = (pos, far, reached) => (pos <= far ? "now" : reached < far ? "drop" : "hold");

// السبر: الكلمات اللي نطّها القارئ بين آخر موضع (reached، و-1 قبل البداية) والموضع الجديد idx.
// لحد ٤ كلمات منعتبرها تأخّر من المحرك مو نطّ (والنطّ الصغير بيمسكه فاحص الأخطاء).
export function skippedWords(reached, idx) {
  const n = idx - reached - 1;
  return n > 4 ? Array.from({ length: n }, (_, k) => reached + 1 + k) : [];
}

// "راجع كلامي": من وين يبلّش المقطع (بالعينات 16k). before = امتى وصل لكل كلمة قبل الغلط، الأقرب أولاً.
// وصوله للكلمة الثالثة قبل الغلط = بداية الكلمتين اللي قبله. إذا ما إلها توقيت: ٤ ثواني قبل الغلط.
export function clipStart(before, at) {
  const t = before.slice(2).find((x) => x !== undefined && x < at);
  return Math.max(0, t === undefined || at - t > 10 * 16000 ? at - 4 * 16000 : t - 8000);
}

// التسميع: القارئ نطّ لقدّام من آية لآية؟ ساعتها منضل واقفين محلنا وما منلحقه.
// between = كم كلمة بين آخر موضع وصله والموضع الجديد (القصير ممكن يكون تأخّر من المحرك).
export const jumpedAhead = (prev, w, between) => !!prev && !!w && prev.surah === w.surah && w.ayah > prev.ayah &&
  (w.ayah - prev.ayah > 1 || between > 4);
