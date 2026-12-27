// Gitter lesen und lösen. Läuft im Browser, im Test und beim Erzeugen der Rätsel.
(function (g) {
  // 'AB.|C..' -> Zeilen, Plätze für Wörter und welche Plätze zu einem Feld gehören
  function lies(text) {
    const z = text.split('|').map(r => [...r]), h = z.length, b = z[0].length, plaetze = [], an = Array.from({ length: h * b }, () => []);
    const da = (y, x) => y >= 0 && x >= 0 && y < h && x < b && z[y][x] !== '.';
    for (const [dy, dx] of [[0, 1], [1, 0]]) for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) {
      if (!da(y, x) || da(y - dy, x - dx) || !da(y + dy, x + dx)) continue;
      const felder = []; for (let i = 0; da(y + dy * i, x + dx * i); i++) felder.push((y + dy * i) * b + x + dx * i);
      felder.forEach(f => an[f].push(plaetze.length));
      plaetze.push({ felder, quer: !!dx, wort: felder.map(f => z[f / b | 0][f % b]).join('') });
    }
    return { b, h, zeichen: z.flat(), plaetze, an };
  }

  // Sucht bis zu zwei Lösungen. stufe: 1 = nur eindeutige Schlüsse, 2 = auch Kreuzungen vergleichen, 3 = ausprobieren
  function loese(r, fest = [], buch = [], maxSchritte = 400) {
    const P = r.plaetze, W = P.map(p => p.wort), kreuz = P.map(() => []);
    r.an.forEach((a, f) => { if (a.length === 2) { const [p, q] = a, i = P[p].felder.indexOf(f), j = P[q].felder.indexOf(f); kreuz[p].push([i, q, j]); kreuz[q].push([j, p, i]); } });
    let stufe = 1, schritte = 0; const loesungen = [];
    const gegeben = new Map(buch.map(f => [f, r.zeichen[f]]));
    const start = P.map((p, i) => fest.includes(i) ? [i] : W.map((_, w) => w).filter(w => W[w].length === p.felder.length && !fest.includes(w) && p.felder.every((f, k) => !gegeben.has(f) || gegeben.get(f) === W[w][k])));
    function schliesse(K) {
      for (;;) {
        let neu = false;
        // Ein Platz hat nur ein Wort, oder ein Wort nur einen Platz
        for (let p = 0; p < K.length; p++) {
          if (!K[p].length) return false;
          if (K[p].length > 1) continue;
          const w = K[p][0];
          for (let q = 0; q < K.length; q++) if (q !== p && K[q].includes(w)) { K[q] = K[q].filter(v => v !== w); neu = true; }
          for (const [i, q, j] of kreuz[p]) { const n = K[q].filter(v => W[v][j] === W[w][i]); if (n.length < K[q].length) { K[q] = n; neu = true; } }
        }
        const wo = W.map(() => []); K.forEach((k, p) => k.forEach(w => wo[w].push(p)));
        for (let w = 0; w < W.length; w++) { if (!wo[w].length) return false; if (wo[w].length === 1 && K[wo[w][0]].length > 1) { K[wo[w][0]] = [w]; neu = true; } }
        if (neu) continue;
        for (let p = 0; p < K.length; p++) for (const [i, q, j] of kreuz[p]) {
          const s = new Set(K[q].map(v => W[v][j])), n = K[p].filter(v => s.has(W[v][i]));
          if (n.length < K[p].length) { K[p] = n; neu = true; stufe = Math.max(stufe, 2); }
        }
        if (!neu) return true;
      }
    }
    (function rek(K) {
      if (loesungen.length > 1 || ++schritte > maxSchritte || !schliesse(K)) return;
      let p = -1; K.forEach((k, i) => { if (k.length > 1 && (p < 0 || k.length < K[p].length)) p = i; });
      if (p < 0) { loesungen.push(K.map(k => W[k[0]])); return; }
      stufe = 3;
      for (const w of K[p]) { const n = K.slice(); n[p] = [w]; rek(n); }
    })(start);
    return { loesungen, stufe, schritte, fertig: schritte <= maxSchritte };
  }
  const G = { lies, loese };
  if (typeof module !== 'undefined') module.exports = G; else g.Gitter = G;
})(this);
