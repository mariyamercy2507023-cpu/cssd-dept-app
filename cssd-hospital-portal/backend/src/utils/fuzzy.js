function levenshtein(a = '', b = '') {
  const s = String(a).toLowerCase();
  const t = String(b).toLowerCase();
  if (!s.length) return t.length;
  if (!t.length) return s.length;

  const prev = new Array(t.length + 1);
  const curr = new Array(t.length + 1);
  for (let j = 0; j <= t.length; j++) prev[j] = j;

  for (let i = 1; i <= s.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= t.length; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= t.length; j++) prev[j] = curr[j];
  }
  return prev[t.length];
}

function similarityScore(queryStr, targetStr) {
  const q = String(queryStr || '').trim().toLowerCase();
  const t = String(targetStr || '').trim().toLowerCase();
  if (!q || !t) return 0;
  if (t === q) return 1.0;
  if (t.includes(q)) return 0.92;

  const qTokens = q.split(/\s+/).filter(Boolean);
  const tTokens = t.split(/[\s\-_\/]+/).filter(Boolean);

  let totalBest = 0;
  for (const qt of qTokens) {
    let best = 0;
    for (const tt of tTokens) {
      if (tt.startsWith(qt)) best = Math.max(best, 0.9);
      else if (tt.includes(qt)) best = Math.max(best, 0.85);
      else {
        const dist = levenshtein(qt, tt);
        const sim = 1 - dist / Math.max(qt.length, tt.length, 1);
        if (sim > best) best = sim;
      }
    }
    const fullSim = 1 - levenshtein(qt, t) / Math.max(qt.length, t.length, 1);
    totalBest += Math.max(best, fullSim);
  }
  return totalBest / qTokens.length;
}

function rankFuzzyItems(items, queryStr, fields, threshold = 0.52) {
  const q = String(queryStr || '').trim();
  if (!q) return items;

  const scored = [];
  for (const item of items) {
    let maxScore = 0;
    for (const field of fields) {
      const val = item[field];
      if (val !== null && val !== undefined) {
        const s = similarityScore(q, String(val));
        if (s > maxScore) maxScore = s;
      }
    }
    if (maxScore >= threshold) {
      scored.push({ ...item, _fuzzy_score: Number(maxScore.toFixed(3)) });
    }
  }
  scored.sort((a, b) => b._fuzzy_score - a._fuzzy_score);
  return scored;
}

module.exports = { levenshtein, similarityScore, rankFuzzyItems };
