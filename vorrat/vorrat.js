// Rechnet mit Vorräten und Einkaufsliste. Keine Oberfläche, kein Speicher: alles hier ist testbar.
// Daten: {v:1, vorrat:[Artikel], extra:[Zettel], korb:[Gekauft]}
//  Artikel {id,name,einheit,min,ort,posten:[{id,menge,bis}],kaufen,geaendert}
//    bis:    'JJJJ-MM-TT' oder null, je Posten ein eigenes Datum
//    kaufen: null = automatisch (was bis zur Mindestmenge fehlt), Zahl = von Hand festgelegt, 0 = diesmal nicht
//  Zettel  {id,name,einheit,menge,geaendert}   von Hand notiert, gehört zu keinem Vorrat
//  Gekauft {id,artikel,posten,vorher,name,einheit,menge,zettel}   abgehakt, lässt sich zurücknehmen
// IDs und Zeitstempel sind da, damit später mehrere Geräte abgeglichen werden können.
(root => {
const EINHEITEN = [ // [Anzeige, Mehrzahl, Schritt, gesprochen]
  ['Stück', 'Stück', 1, 'stück|stücke|mal|x|×'], ['Packung', 'Packungen', 1, 'packung|packungen|päckchen|pack|packs|paket|pakete|pckg|pkg'],
  ['Dose', 'Dosen', 1, 'dose|dosen'], ['Flasche', 'Flaschen', 1, 'flasche|flaschen'], ['Glas', 'Gläser', 1, 'glas|gläser'],
  ['Becher', 'Becher', 1, 'becher'], ['Beutel', 'Beutel', 1, 'beutel'], ['Tüte', 'Tüten', 1, 'tüte|tüten'], ['Tafel', 'Tafeln', 1, 'tafel|tafeln'],
  ['Tube', 'Tuben', 1, 'tube|tuben'], ['Rolle', 'Rollen', 1, 'rolle|rollen'], ['Kasten', 'Kästen', 1, 'kasten|kästen|kiste|kisten'],
  ['Bund', 'Bund', 1, 'bund'], ['Netz', 'Netze', 1, 'netz|netze'],
  ['g', 'g', 100, 'g|gr|gramm'], ['kg', 'kg', .5, 'kg|kilo|kilos|kilogramm|pfund'], ['ml', 'ml', 100, 'ml|milliliter'], ['l', 'l', .5, 'l|liter'],
];
const ORTE = ['Kühlschrank', 'Gefrierfach', 'Vorratsschrank', 'Keller'];
const ORT_WORTE = { gefrierschrank: 'Gefrierfach', gefriertruhe: 'Gefrierfach', tiefkühler: 'Gefrierfach', tiefkühlfach: 'Gefrierfach', tiefkühltruhe: 'Gefrierfach', froster: 'Gefrierfach' };
const ZAHLEN = { ein: 1, eine: 1, einen: 1, einem: 1, einer: 1, zwei: 2, zwo: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12, fünfzehn: 15, zwanzig: 20, dreißig: 30, fünfzig: 50, hundert: 100, zweihundert: 200, dreihundert: 300, vierhundert: 400, fünfhundert: 500, anderthalb: 1.5, eineinhalb: 1.5, zweieinhalb: 2.5, halb: .5, halbe: .5, halber: .5, halbes: .5, halben: .5 };
const UMRECHNEN = { 'kg>g': 1000, 'g>kg': 1 / 1000, 'l>ml': 1000, 'ml>l': 1 / 1000 };

const rund = n => Math.round(n * 1000) / 1000;
const neueId = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
const einheitVon = w => EINHEITEN.find(e => e[3].split('|').includes(w.toLowerCase().replace(/\.$/, '')))?.[0];
const schritt = e => EINHEITEN.find(x => x[0] === e)?.[2] ?? 1;
const umrechnen = (menge, von, nach) => von === nach ? menge : UMRECHNEN[von + '>' + nach] ? rund(menge * UMRECHNEN[von + '>' + nach]) : null;
const zahlText = n => String(rund(n)).replace('.', ',');
const zahlLesen = s => { const t = String(s).trim().replace(',', '.'); return /^\d*\.?\d+$|^\d+\.$/.test(t) ? rund(+t) : null; };
// „3 Dosen", „500 g"; Stück ohne Wort: „3"
const mengeText = (n, e) => zahlText(n) + (e && e !== 'Stück' ? ' ' + (n === 1 ? e : EINHEITEN.find(x => x[0] === e)?.[1] ?? e) : '');

// ---- Text oder Sprache lesen: „3 Dosen Tomaten, 2 Liter Milch in den Kühlschrank" → [{name,menge,einheit,ort}]
// menge/einheit/ort sind null, wenn nichts dazu gesagt wurde.
const FUELL = /^(?:(?:ich|wir|man) (?:brauche?n?|habe?n?|hab|kaufe?n?|will|wollen)|brauchen? (?:ich|wir)|und|oder|also|dann|noch|auch|bitte|mal|äh+m?|hm+|so|dazu|außerdem|etwas|ein paar|ein bisschen|setze?|schreibe?)(?![\p{L}])[\s:]*/iu;
const SCHLUSS = /[\s,]+(?:(?:auf|zu|von) (?:die|der|den) (?:einkaufsliste|einkaufszettel|liste)|(?:ein)?kaufen|hinzufügen|dazu|bitte|noch|gekauft|da|setzen|schreiben)$/iu;
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ZAHL = `\\d+(?:[.,]\\d+)?|${Object.keys(ZAHLEN).sort((a, b) => b.length - a.length).join('|')}`;
const WORT_ENDE = '(?![\\p{L}\\d%]|[.,]\\d|\\s*%|\\s*prozent)';
const MENGE = new RegExp(`^(?:(?:ein|eine|einen)\\s+(?=halb))?(?:(\\d+(?:[.,]\\d+)?)\\s*(kg|g|ml|l|x|×)|(${ZAHL}))${WORT_ENDE}\\s*`, 'iu');

function lies(text, orte = ORTE) {
  const ortWort = Object.fromEntries([...orte.map(o => [o.toLowerCase(), o]), ...Object.entries(ORT_WORTE).filter(([, o]) => orte.includes(o))]);
  const ORT = new RegExp(`(?:^|\\s)(?:(?:in|im|ins|auf|aus)\\s+)(?:(?:den|die|das|dem|der)\\s+)?(${Object.keys(ortWort).sort((a, b) => b.length - a.length).map(reEsc).join('|')})(?![\\p{L}])[\\s:]*`, 'iu');
  const teile = text.split(/\n+|;|,(?!\d)|(?<!\d),|[.!?](?=\s|$)|\s+(?:und|sowie|plus)\s+/iu).flatMap(t => {
    // Ohne Satzzeichen beginnt mit jeder Menge etwas Neues: „3 Dosen Mais 2 Liter Milch"
    const aus = [''];
    const w = t.trim().split(/\s+/).filter(Boolean);
    w.forEach((x, i) => {
      const da = aus.at(-1), rest = w.slice(i).join(' ');
      if (da && MENGE.test(rest) && !MENGE.test(da.split(' ').at(-1)) && !/(?:type|typ|nr\.?|nummer|größe)$/i.test(da)) aus.push('');
      aus[aus.length - 1] += (aus.at(-1) && ' ') + x;
    });
    return aus;
  });
  const funde = []; let ort = null;
  for (let t of teile) {
    let hier = null, vorn = false;
    t = t.replace(ORT, (m, o, pos) => { hier = ortWort[o.toLowerCase()]; vorn = !t.slice(0, pos).trim(); return ' '; }).trim();
    // Ort am Ende gilt rückwirkend, Ort am Anfang für alles Folgende
    if (hier && !vorn) for (let i = funde.length - 1; i >= 0 && !funde[i].ort; i--) funde[i].ort = hier;
    if (hier) ort = vorn ? hier : null;
    for (let v; v !== t;) { v = t; t = t.replace(FUELL, '').replace(SCHLUSS, '').replace(/^[\s,:.–-]+|[\s,:.–-]+$/g, ''); }
    let menge = null, einheit = null;
    const m = t.match(MENGE);
    if (m) {
      menge = m[1] ? zahlLesen(m[1]) : ZAHLEN[m[3].toLowerCase()] ?? zahlLesen(m[3]);
      t = t.slice(m[0].length);
      if (m[2]) einheit = einheitVon(m[2]);
      else {
        const [w] = t.split(/\s/), e = w && einheitVon(w);
        if (e) { einheit = e; t = t.slice(w.length).trim(); if (/^pfund$/i.test(w)) menge /= 2; }
      }
    }
    t = t.replace(/^(?:von der|vom|von)\s+/i, '').trim();
    const vor = funde.at(-1);
    if (!t) { // „Milch 2 Liter": Menge gehört zum Vorigen. Große nackte Zahl ist eher Teil des Namens („Mehl 405")
      if (menge && vor && vor.menge === null) { if (!einheit && menge >= 100) vor.name += ' ' + zahlText(menge); else { vor.menge = menge; vor.einheit = einheit; if (hier) vor.ort = hier; } }
      continue;
    }
    if (!/[\p{L}\d]/u.test(t)) continue;
    funde.push({ name: (t[0].toLocaleUpperCase('de') + t.slice(1)).slice(0, 80), menge: menge || null, einheit, ort: hier || ort });
  }
  return funde;
}

// ---- Namen vergleichen: „Tomate" = „Tomaten", „Ei" = „Eier", „Apfel" = „Äpfel"
const glatt = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss').replace(/[^\p{L}\d]+/gu, ' ').trim();
const stamm = s => glatt(s).replace(/(?<=..)(?:en|er|n|e)$/, '');
function finde(liste, name, einheit) {
  const passt = liste.filter(a => !einheit || umrechnen(1, einheit, a.einheit) !== null);
  return passt.find(a => glatt(a.name) === glatt(name)) || passt.find(a => stamm(a.name) === stamm(name));
}

// ---- Bestand
const bestand = a => rund(a.posten.reduce((s, p) => s + p.menge, 0));
const fehlt = a => Math.max(0, rund(a.min - bestand(a)));
const zuKaufen = a => a.kaufen ?? fehlt(a);
const zuerst = (a, b) => (a.bis || '9999') < (b.bis || '9999') ? -1 : (a.bis || '9999') > (b.bis || '9999') ? 1 : 0;
// Nach jeder Änderung am Bestand: eine Festlegung von Hand gilt nur, solange sie noch reicht
function geaendert(a) { a.posten = a.posten.filter(p => p.menge > 0).sort(zuerst); if (a.kaufen !== null && fehlt(a) > a.kaufen) a.kaufen = null; a.geaendert = Date.now(); }
function rein(a, menge, bis = null) {
  let p = a.posten.find(x => x.bis === bis);
  if (p) p.menge = rund(p.menge + menge); else a.posten.push(p = { id: neueId(), menge, bis });
  geaendert(a);
}
// Nimmt immer zuerst, was am frühesten abläuft
function raus(a, menge) {
  for (const p of [...a.posten].sort(zuerst)) { const n = Math.min(p.menge, menge); p.menge = rund(p.menge - n); menge = rund(menge - n); if (menge <= 0) break; }
  geaendert(a);
}
const artikel = d => ({ id: neueId(), name: '', einheit: 'Stück', min: 1, ort: 'Vorratsschrank', posten: [], kaufen: null, geaendert: Date.now(), ...d });

// Gelesenes in den Vorrat legen. Bekanntes wird erhöht, Neues angelegt. Gibt [{artikel,menge,neu}] zurück.
function einlagern(d, funde) {
  return funde.map(f => {
    let a = finde(d.vorrat, f.name, f.einheit);
    const neu = !a, menge = f.menge ?? schritt(f.einheit || a?.einheit);
    // Bei Gramm und Milliliter ist „mindestens 1" sinnlos: dann 100
    if (neu) d.vorrat.push(a = artikel({ name: f.name, einheit: f.einheit || 'Stück', ort: f.ort || 'Vorratsschrank', min: Math.max(1, schritt(f.einheit)) }));
    const m = f.einheit ? umrechnen(menge, f.einheit, a.einheit) : menge;
    rein(a, m);
    return { artikel: a, menge: m, neu };
  });
}

// ---- Einkaufsliste
// Offene Zeilen: was im Vorrat fehlt oder extra gewünscht ist, dazu die Zettel
function offen(d) {
  return [
    ...d.vorrat.filter(a => zuKaufen(a) > 0).map(a => ({ id: a.id, art: 'vorrat', name: a.name, einheit: a.einheit, menge: zuKaufen(a), artikel: a })),
    ...d.extra.map(x => ({ id: x.id, art: 'extra', name: x.name, einheit: x.einheit, menge: x.menge, zettel: x })),
  ].sort((a, b) => a.name.localeCompare(b.name, 'de'));
}
// Von Hand notieren. Gibt es den Vorrat schon, hängt sich der Wunsch dort an, damit Abhaken ihn auffüllt.
function notieren(d, funde) {
  for (const f of funde) {
    const a = finde(d.vorrat, f.name, f.einheit);
    if (a) { a.kaufen = Math.max(zuKaufen(a), f.menge === null ? schritt(a.einheit) : f.einheit ? umrechnen(f.menge, f.einheit, a.einheit) : f.menge); a.geaendert = Date.now(); continue; }
    const x = d.extra.find(x => stamm(x.name) === stamm(f.name));
    if (x) { if (f.menge !== null) Object.assign(x, { menge: f.menge, einheit: f.einheit, geaendert: Date.now() }); }
    else d.extra.push({ id: neueId(), name: f.name, einheit: f.einheit, menge: f.menge, geaendert: Date.now() });
  }
}
// menge 0 oder null nimmt die Zeile von der Liste
function mengeSetzen(d, id, menge) {
  const a = d.vorrat.find(x => x.id === id);
  if (a) { a.kaufen = menge || 0; if (a.kaufen === fehlt(a)) a.kaufen = null; a.geaendert = Date.now(); }
  else if (menge) Object.assign(d.extra.find(x => x.id === id) || {}, { menge, geaendert: Date.now() });
  else d.extra = d.extra.filter(x => x.id !== id);
}
function abhaken(d, id) {
  const z = offen(d).find(x => x.id === id); if (!z) return;
  const k = { id: neueId(), name: z.name, einheit: z.einheit, menge: z.menge, artikel: null, posten: null, vorher: null, zettel: null };
  if (z.art === 'vorrat') {
    const a = z.artikel, p = { id: neueId(), menge: z.menge, bis: null };
    Object.assign(k, { artikel: a.id, posten: p.id, vorher: a.kaufen });
    a.posten.push(p); a.kaufen = null; geaendert(a);
  } else { k.zettel = z.zettel; d.extra = d.extra.filter(x => x !== z.zettel); }
  d.korb.push(k);
}
function zuruecklegen(d, id) {
  const k = d.korb.find(x => x.id === id); if (!k) return;
  d.korb = d.korb.filter(x => x !== k);
  if (k.zettel) { d.extra.push(k.zettel); return; }
  const a = d.vorrat.find(x => x.id === k.artikel); if (!a) return;
  const p = a.posten.find(x => x.id === k.posten);
  // Nur zurücknehmen, was vom Gekauften noch da ist
  if (p) p.menge = Math.max(0, rund(p.menge - k.menge));
  geaendert(a); a.kaufen = k.vorher;
}

// ---- Haltbarkeit
const isoTag = (t = new Date()) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
const tageBis = (bis, heute = isoTag()) => Math.round((Date.parse(bis) - Date.parse(heute)) / 864e5);
const bald = (d, tage = 7, heute = isoTag()) => d.vorrat.flatMap(a => a.posten.filter(p => p.bis && tageBis(p.bis, heute) <= tage).map(p => ({ artikel: a, posten: p, tage: tageBis(p.bis, heute) }))).sort((a, b) => a.tage - b.tage);

const leer = () => ({ v: 1, vorrat: [], extra: [], korb: [] });
root.Vorrat = { EINHEITEN, ORTE, lies, glatt, stamm, finde, schritt, zahlText, zahlLesen, mengeText, neueId, bestand, fehlt, zuKaufen, rein, raus, geaendert, artikel, einlagern, offen, notieren, mengeSetzen, abhaken, zuruecklegen, isoTag, tageBis, bald, leer };
if (typeof module !== 'undefined') module.exports = root.Vorrat;
})(globalThis);
