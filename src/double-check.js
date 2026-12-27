// ما منزمّر على التشكيل/التجويد من أول سمعة: المحرك بيرجع يسمع نفس الكلمة من التسجيل بمقطع أوسع شوي،
// وما بيطلع الخطأ إلا إذا طلع نفسه بكل المراجعات. المراجعة إلها سقف وقت، حتى ما تتأخر الزمرة.
export function withDoubleCheck(tilawa, budgetMs = 1500, now = () => performance.now()) {
  const v = tilawa?.model?.wordVerifier;
  if (!v?.verifyWord) return tilawa;
  const verify = v.verifyWord.bind(v);
  const same = (a, b) => a.siteKey === b.siteKey && a.judgment.errorClass === b.judgment.errorClass && a.judgment.observed === b.judgment.observed;
  v.verifyWord = async (site, ...rest) => {
    const start = now();
    let found = await verify(site, ...rest);
    // "غير متأكد" التطبيق أصلاً بيتجاهله، فما في داعي نراجعه
    if (!found.some((j) => j.judgment.state === "confirmed")) return found;
    // المحرك ما بيقبل مقطع أطول من 3.8 ثانية: الكلمات الطويلة منراجعها بمقطع أضيق بدل الأوسع
    const long = (site.cropEndFrame40 - site.cropStartFrame40 + 4) * 4 + 12 > 380;
    for (const [i, d] of (long ? [-1, -2] : [1, 2]).entries()) {
      if (i && now() - start > budgetMs) break;   // مراجعة وحدة على الأقل، والتانية إذا في وقت
      const again = await verify({ ...site, cropStartFrame40: Math.max(0, site.cropStartFrame40 - d), cropEndFrame40: site.cropEndFrame40 + d }, ...rest);
      found = found.filter((a) => again.some((b) => same(a, b)));
      if (!found.length) break;
    }
    return found;
  };
  return tilawa;
}
