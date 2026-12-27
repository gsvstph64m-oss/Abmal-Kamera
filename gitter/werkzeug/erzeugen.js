// Erzeugt raetsel.js neu: node werkzeug/erzeugen.js
// Achtung: Der Spielstand auf den Geräten hängt an der Rätselnummer. Neue Rätsel nur hinten anhängen, wenn alte erhalten bleiben sollen.
const fs = require('fs'), path = require('path'), { Worker, isMainThread, workerData, parentPort } = require('worker_threads'), G = require('../gitter.js');
const ANZAHL = 100;
// woerter: wie viele der häufigsten "weiteren Wörter" dazukommen (gleichmäßig verteilt), stufe: erlaubte Lösungswege
const STUFEN = {
  leicht: { b: 9, h: 9, min: 3, max: 7, weitere: 0, fest: 2, buch: 0, stufe: [1] },
  mittel: { b: 11, h: 13, min: 4, max: 9, weitere: .4, fest: 1, buch: 0, stufe: [1, 2] },
  schwer: { b: 13, h: 15, min: 4, max: 9, weitere: 1, fest: 0, buch: 1, stufe: [2] },
  experte: { b: 15, h: 19, min: 4, max: 10, weitere: 1, fest: 0, buch: 0, stufe: [2, 3] },
};
if (isMainThread) {
  const aus = {}; let offen = 0;
  for (const s of Object.keys(STUFEN)) {
    offen++;
    new Worker(__filename, { workerData: s }).on('message', m => {
      aus[s] = m.liste; console.log(s, m.info);
      if (!--offen) fs.writeFileSync(path.join(__dirname, '../raetsel.js'), '// Erzeugt mit werkzeug/erzeugen.js: [Gitter, vorgegebene Wörter (Platz), vorgegebene Buchstaben (Feld)]\nconst RAETSEL={\n' + Object.keys(STUFEN).map(k => `${k}:[\n${aus[k].map(r => JSON.stringify(r)).join(',\n')}]`).join(',\n') + '};\nif(typeof module!=="undefined")module.exports=RAETSEL;\n');
    });
  }
} else {
  const S = STUFEN[workerData];
  let saat = [...workerData].reduce((a, c) => a * 31 + c.charCodeAt() | 0, 7);
  const zuf = () => { saat = saat + 0x6D2B79F5 | 0; let t = Math.imul(saat ^ saat >>> 15, 1 | saat); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const wahl = a => a[zuf() * a.length | 0], misch = a => { for (let i = a.length - 1; i > 0; i--) { const j = zuf() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const [haupt, weitere] = fs.readFileSync(path.join(__dirname, 'woerter.txt'), 'utf8').split('# Weitere Wörter').map(t => t.split('\n').filter(w => w && w[0] !== '#'));
  const alle = [...haupt, ...weitere.filter(() => zuf() < S.weitere)], nachLaenge = {}, benutzt = {};
  for (const w of alle) (nachLaenge[w.length] ||= []).push(w);

  // Leeres Gitter: jede zweite Zeile und Spalte, punktsymmetrisch geteilt, bis jede Wortlänge passt
  function muster() {
    const { b, h, min, max } = S, m = Array.from({ length: h }, (_, y) => Array.from({ length: b }, (_, x) => !(y % 2 && x % 2)));
    const weg = (y, x) => { m[y][x] = m[h - 1 - y][b - 1 - x] = false; };
    for (let runde = 0; runde < 200; runde++) {
      const lang = [], kurz = [];
      for (const quer of [true, false]) for (let i = 0; i < (quer ? h : b); i += 2) {
        let l = [];
        for (let j = 0; j <= (quer ? b : h); j++) {
          const f = quer ? [i, j] : [j, i];
          if (j < (quer ? b : h) && m[f[0]][f[1]]) l.push(f); else { if (l.length > max) lang.push(l); else if (l.length > 1 && l.length < min) kurz.push(l); l = []; }
        }
      }
      if (kurz.length) { for (const [y, x] of wahl(kurz)) if (y % 2 || x % 2) weg(y, x); else if (zuf() < .15) weg(y, x); continue; }
      if (lang.length) { weg(...wahl(wahl(lang))); continue; }
      break;
    }
    const r = G.lies(m.map(z => z.map(c => c ? '?' : '.').join('')).join('|'));
    if (r.plaetze.some(p => p.felder.length < min || p.felder.length > max)) return;
    if (r.zeichen.some((c, f) => c !== '.' && !r.an[f].length)) return;
    // Zusammenhängend, dicht genug, jedes Wort kreuzt mindestens zwei andere
    if (r.plaetze.some(p => p.felder.filter(f => r.an[f].length > 1).length < 2)) return;
    if (r.zeichen.filter(c => c !== '.').length < b * h * .55) return;
    const da = new Set([0]), q = [0]; while (q.length) for (const f of r.plaetze[q.pop()].felder) for (const p of r.an[f]) if (!da.has(p)) { da.add(p); q.push(p); }
    return da.size === r.plaetze.length ? r : undefined;
  }
  function fuelle(r) {
    const z = r.zeichen.map(() => ''), P = r.plaetze, dabei = new Set(), gesetzt = P.map(() => false); let n = 0;
    const passt = p => nachLaenge[P[p].felder.length].filter(w => !dabei.has(w) && P[p].felder.every((f, i) => !z[f] || z[f] === w[i]));
    return (function rek(k) {
      if (k === P.length) return true;
      if (++n > 1500) return false;
      let bp = -1, bw; for (let p = 0; p < P.length; p++) if (!gesetzt[p] && P[p].felder.some(f => z[f]) || !gesetzt[p] && !k) { const w = passt(p); if (bp < 0 || w.length < bw.length) { bp = p; bw = w; } if (!w.length) return false; }
      // Selten benutzte Wörter zuerst, damit sich die Rätsel unterscheiden
      const wert = new Map(bw.map(w => [w, (benutzt[w] || 0) + zuf()])); bw.sort((a, c) => wert.get(a) - wert.get(c));
      gesetzt[bp] = true;
      for (const w of bw.slice(0, 8)) {
        const alt = P[bp].felder.map(f => z[f]); P[bp].felder.forEach((f, i) => z[f] = w[i]); dabei.add(w);
        if (rek(k + 1)) return true;
        P[bp].felder.forEach((f, i) => z[f] = alt[i]); dabei.delete(w);
        if (n > 1500) return false;
      }
      gesetzt[bp] = false; return false;
    })(0) && z.map((c, f) => c || '.').join('').match(new RegExp(`.{${r.b}}`, 'g')).join('|');
  }
  const liste = [], muster_ = new Set(), info = { versuche: 0, plaetze: 0, mehrdeutig: 0, stufen: {}, vorgaben: 0 }, t0 = Date.now();
  while (liste.length < ANZAHL) {
    if (Date.now() - t0 > 40000) { info.abbruch = liste.length; break; }
    const m = muster(); if (!m) continue;
    const bild = m.zeichen.join(''); if (muster_.has(bild)) continue;
    const text = fuelle(m); if (!text) continue;
    info.versuche++;
    const r = G.lies(text), lang = misch(r.plaetze.map((_, i) => i));
    let gut;
    for (let v = 0; v < 6 && !gut; v++) {
      const fest = misch(lang).slice(0, S.fest), buch = [];
      for (let k = 0; k < S.buch; k++) buch.push(wahl(r.zeichen.map((c, f) => f).filter(f => r.zeichen[f] !== '.' && !buch.includes(f))));
      for (let nach = 0; nach < 3; nach++) {
        const e = G.loese(r, fest, buch);
        if (!e.fertig || !e.loesungen.length) break;
        if (e.loesungen.length === 1) { info.stufen[e.stufe] = (info.stufen[e.stufe] || 0) + 1; if (S.stufe.includes(e.stufe)) gut = [text, fest, buch]; break; }
        // Mehrdeutig: einen Buchstaben vorgeben, der die Lösungen unterscheidet
        info.mehrdeutig++;
        const andere = [...r.zeichen]; const falsch = e.loesungen.find(l => l.some((w, i) => w !== r.plaetze[i].wort));
        r.plaetze.forEach((p, i) => p.felder.forEach((f, j) => andere[f] = falsch[i][j]));
        const u = r.zeichen.map((c, f) => f).filter(f => andere[f] !== r.zeichen[f]); if (!u.length) break;
        buch.push(wahl(u));
      }
    }
    if (!gut) continue;
    muster_.add(bild); r.plaetze.forEach(p => benutzt[p.wort] = (benutzt[p.wort] || 0) + 1);
    liste.push(gut); info.plaetze += r.plaetze.length / ANZAHL; info.vorgaben += gut[2].length / ANZAHL;
  }
  // Innerhalb einer Stufe wächst das Gitter langsam an
  const zahl = new Map(liste.map(l => [l, G.lies(l[0]).plaetze.length])); liste.sort((a, c) => zahl.get(a) - zahl.get(c));
  info.sek = (Date.now() - t0) / 1000; info.woerter = Object.keys(benutzt).length; parentPort.postMessage({ liste, info });
}
