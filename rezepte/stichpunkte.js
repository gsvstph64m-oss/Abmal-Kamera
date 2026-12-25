// Macht aus frei gesprochenem Text Stichpunkte: {zutaten:[…], schritte:[…]}
// Läuft komplett auf dem Gerät, nur mit Regeln. Spracherkennung liefert oft keine Satzzeichen.
(root => {
const EINHEITEN = {
  g: 'g|gramm', kg: 'kg|kilo|kilogramm', ml: 'ml|milliliter', cl: 'cl|zentiliter', l: 'l|liter',
  EL: 'el|esslöffel', TL: 'tl|teelöffel', '': 'prisen?|tassen?|becher|päckchen|packung(?:en)?|dosen?|bund|zehen?|scheiben?|stück|würfel|glas|gläser|handvoll|schuss|spritzer|messerspitzen?|blatt|blätter|stangen?|zweige?|flaschen?|beutel|knollen?|tropfen|köpfe|kopf',
};
const ZAHLEN = { ein: 1, eine: 1, einen: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12, zwanzig: 20, fünfzig: 50, hundert: 100, zweihundert: 200, dreihundert: 300, vierhundert: 400, fünfhundert: 500, anderthalb: '1½', eineinhalb: '1½', halbe: '½', halber: '½', halbes: '½', halben: '½' };
// Nach einer Zahl, aber keine Zutat
const KEINE_ZUTAT = /^(minuten?|min|stunden?|std|sekunden?|grad|celsius|°c?|cm|mm|zentimeter|millimeter|personen|portionen|uhr|mal|prozent|hälften?|teile?n?|stufe|tage?n?|nacht|viertelstunde|weile|moment|schüsseln?|pfannen?|topf|töpfe|\p{L}*form|formen|\p{L}*blech|bleche|\p{L}*ofen|\p{L}*teig|masse|löffel|gabel|messer|schneebesen|mixer|tuch|sieb|brett|teller|deckel|kühlschrank|kugeln?|rollen?|mulde|rezept|gericht|soße|sauce|schichten?|seiten?|streifen|ringe|stücke|scheiben|würfel|schuss|drittel|viertel|hälfte)$/iu;

const A = '(?<![\\p{L}\\d])', Z = '(?![\\p{L}\\d])';
const re = (s, f = 'iu') => new RegExp(s, f);
const ZAHL = `(?:\\d+(?:[.,/]\\d+)?(?:\\s?[½¼¾])?|[½¼¾]|(?:ein(?:e|en)?\\s+)?halb(?:e[rsn]?)${Z}|${Object.keys(ZAHLEN).filter(k => !k.startsWith('halb')).sort((a, b) => b.length - a.length).join('|')})`;
const MENGE = `(?:ein bisschen|ein wenig|ein paar|etwas|${ZAHL}(?:\\s*(?:-|–|bis)\\s*${ZAHL})?)`;
const EINHEIT = `(?:${Object.values(EINHEITEN).join('|')})`;
const ZUTAT = re(`${A}(?<menge>${MENGE})(?![\\p{L}])\\s*(?:(?<adj>gestrichene[rn]?|gehäufte[rn]?|kleine[rs]?|große[rs]?)\\s+(?=${EINHEIT}${Z}))?(?:(?<einheit>${EINHEIT})${Z}\\.?\\s*)?(?<name>(?:\\p{L}+(?:e|er|es|en)\\s+){0,3}?[\\p{L}][\\p{L}-]*)`, 'giu');
const FUELL = /^(?:(?:und|also|äh+m?|so|ja|okay|dann|danach|anschließend|nun|jetzt|zuerst|zunächst|als erstes|als nächstes|im anschluss|daraufhin|zum schluss|zuletzt|am ende)(?![\p{L}])[\s,:]*)+/iu;
const INTRO = /^(?:(?:die |als )?zutaten(?: sind)?|(?:man|du|ich|wir|ihr)\s+(?:brauch(?:t|st|e|en)|benötig(?:t|st|e|en)|nehm(?:e|en|t)|nimm(?:t|st))|(?:brauchen|brauche) (?:wir|ich)|(?:dafür|dazu|hierfür|für den \p{L}+|für die \p{L}+) (?:brauch(?:t|e|en|st)|benötig(?:t|e|en|st))\s+(?:man|du|ich|wir|ihr))(?![\p{L}])[\s,:]*/iu;
const NEBENSATZ = /^(?:bis|damit|dass|wenn|sodass|so dass|weil|während|die|der|das|den|dem|ohne|um|wobei|aber|falls|sobald|nachdem|bevor|oder|also)(?![\p{L}])/iu;
const KEIN_VERB = /^(?:neben|wegen|gegen|zwischen|oben|unten|innen|außen|einen|den|ihren|seinen|allen|diesen|jeden|können|müssen|sollen|wollen|dürfen|zusammen|kleinen|großen|restlichen|beiden)$/u;

const VERB_VORN = /^(?!(?:mit|seit|neben|gegen|zwischen|wegen|eine|die|alle|ohne|bitte)\s)\p{Ll}+(?:e|en|t|st|ern|eln)\s+(?:ich|wir|man|du|ihr|der|die|das|alles)(?![\p{L}])/u;

const gross = s => s && s[0].toLocaleUpperCase('de') + s.slice(1);
const woerter = s => s.split(/\s+/).filter(Boolean);
const istVerb = w => /^\p{Ll}+(?:en|ern|eln)$/u.test(w) && !KEIN_VERB.test(w);
const putz = s => s.replace(/^[\s,;:.–-]+|[\s,;:.–-]+$/g, '').replace(FUELL, '').replace(/[\s,]+(?:und)?[\s,]*$/iu, '').trim();

function saetze(text) {
  const aus = [];
  text = text.replace(re(`${A}(?:äh+m?|hm+)${Z},?`, 'giu'), ' ')
    .replace(re(`${A}(ca|min|std|usw|evtl|z\\. ?b|tl|el)\\.`, 'giu'), '$1\u0001');
  for (const satz of text.split(/[.!?;]+(?=\s|$)|\n+/)) {
    let teile = [''], w = woerter(satz);
    const neu = () => { if (teile.at(-1)) teile.push(''); };
    for (let i = 0; i < w.length; i++) {
      const da = woerter(teile.at(-1)), rest = w.slice(i).join(' '), vor = da.at(-1) || '';
      const bedingt = /^(?:wenn|sobald|falls|nachdem)$/i.test(da[0] || '');
      const verbDavor = istVerb(vor.replace(/,$/, '')) && da.length >= 3 && !/^(?:wir|sie|man|zu)$/i.test(da.at(-2));
      if (!bedingt && da.length) {
        // „… und dann …", „danach …"
        if (da.length >= 3 && w.length - i >= 3 && /^(?:dann|danach|anschließend|zuerst|zunächst|daraufhin|zuletzt|als (?:erstes|nächstes)|im anschluss|zum schluss)(?![\p{L}])/iu.test(rest)) neu();
        // „Zwiebeln schneiden, Öl erhitzen"
        else if (verbDavor && vor.endsWith(',') && !NEBENSATZ.test(rest)) neu();
        // ohne Satzzeichen: „Zwiebeln schneiden die Butter schmelzen"
        else if (verbDavor && !vor.endsWith(',') && /^(?:der|die|das|den|alles)\s+\S+\s+\S+/iu.test(rest)) neu();
      }
      teile[teile.length - 1] += (teile.at(-1) && ' ') + w[i];
    }
    aus.push(...teile);
  }
  return aus.map(s => putz(s.replaceAll('\u0001', '.'))).filter(Boolean);
}

function mengeText(m) {
  return m.toLowerCase().replace(/ein(?:e|en)?\s+(?=halb)/, '').replace(/\p{L}+/gu, x => ZAHLEN[x] ?? x).replace(/\s*(?:bis|–|-)\s*/, '–');
}
function einheitText(e, menge) {
  if (!e) return '';
  for (const [k, v] of Object.entries(EINHEITEN)) if (k && re(`^(?:${v})$`).test(e)) return k;
  return gross(e.toLowerCase());
}
function findeZutaten(satz) {
  const aus = [];
  ZUTAT.lastIndex = 0;
  for (let m; (m = ZUTAT.exec(satz));) {
    let { menge, adj, einheit, name } = m.groups;
    const davor = satz.slice(0, m.index).trimEnd(), artikel = /^ein(?:e|en)?$/i.test(menge);
    const teile = woerter(name);
    // Name bis zum ersten großgeschriebenen Wort; mit Einheit reicht auch ein kleingeschriebenes
    const n = teile.findIndex(x => /^\p{Lu}/u.test(x));
    let kurz = n >= 0 ? teile.slice(0, n + 1).join(' ') : einheit ? teile[0] : '';
    // Steht hinter dem Kleingeschriebenen noch ein Hauptwort („2 EL gutes Öl")?
    if (n < 0) { const mehr = satz.slice(m.index + m[0].length).match(/^\s+(\p{Lu}[\p{L}-]*)/u); if (mehr && teile.every(x => /(?:e|er|es|en)$/.test(x)) && !/^(?:in|den|die|der|und|oder)$/i.test(teile.at(-1))) kurz = name + ' ' + mehr[1]; }
    const falsch = !kurz || KEINE_ZUTAT.test(woerter(kurz).at(-1)) || /^(?:und|oder|in|mit|auf|für|der|die|das|den|dazu|davon)$/i.test(woerter(kurz)[0])
      || (!einheit && artikel && /(?:^|\s)(?:in|auf|mit|aus|zu|für|durch|um|als|unter|über|bei|nach)$/i.test(davor));
    if (falsch) { ZUTAT.lastIndex = m.index + menge.length; continue; }
    const start = m.index + m[0].length - name.length;
    const ende = start + (satz.startsWith(kurz, start) ? kurz.length : name.length);
    ZUTAT.lastIndex = ende;
    aus.push({ von: m.index, bis: ende, name: kurz, text: [mengeText(menge), adj, einheitText(einheit), kurz].filter(Boolean).join(' ') });
  }
  return aus;
}

function stichpunkte(text) {
  const zutaten = [], schritte = [], namen = new Set();
  const dazu = (t, name) => { if (!zutaten.some(z => z.toLowerCase() === t.toLowerCase())) zutaten.push(t); namen.add(name.toLowerCase()); };
  for (let satz of saetze(text)) {
    let intro = false;
    satz = satz.replace(re(`(?:^|\\s)für (${ZAHL}(?:\\s*(?:-|bis)\\s*${ZAHL})?) (personen|portionen|leute)${Z}`), (_, z, p) => { dazu(`Für ${mengeText(z)} ${gross(p.toLowerCase())}`, p); return ' '; });
    satz = putz(satz).replace(INTRO, () => { intro = true; return ''; });
    if (!satz) continue;
    const funde = findeZutaten(satz);
    funde.forEach(f => dazu(f.text, f.name));
    // Reine Aufzählung am Satzanfang ist kein Arbeitsschritt
    let ende = 0, zahl = 0;
    for (const f of funde) {
      if (!/^[\s,]*(?:(?:und|sowie|noch|dazu|plus|außerdem)[\s,]*)*$/iu.test(satz.slice(ende, f.von))) break;
      ende = f.bis; zahl++;
    }
    let rest = satz.slice(ende);
    const gewuerz = /^[\s,]*(?:(?:und|sowie|noch|dazu|etwas)[\s,]*)*(?:(?:Salz|Pfeffer|Zucker|Öl|Butter|Mehl|Milch|Wasser)(?![\p{L}-])[\s,]*(?:und[\s,]*)?)+$/u;
    if ((zahl || intro) && gewuerz.test(rest)) { for (const [g] of rest.matchAll(/\p{Lu}\p{L}+/gu)) if (!namen.has(g.toLowerCase())) dazu(g, g); continue; }
    if (intro && !zahl) { // „Man braucht Mehl, Eier und Zucker"
      const liste = rest.split(/,\s*|\s+und\s+/).map(s => s.trim()).filter(Boolean);
      if (liste.length && liste.every(s => woerter(s).length <= 3 && /\p{Lu}\p{L}*$/u.test(woerter(s).at(-1)))) { liste.forEach(s => findeZutaten(s).length || dazu(s, s)); continue; }
    }
    if (zahl && (!putz(rest) || intro || (zahl > 1 && /^[\s,]*(?:der|die|das|den|alles)\s/iu.test(rest)))) satz = rest;
    satz = putz(satz);
    // „dann kommen die Zwiebeln dazu": ohne „dann" klänge der Satz wie eine Frage
    if (VERB_VORN.test(satz)) satz = (schritte.length ? 'dann ' : 'zuerst ') + satz;
    if (satz) schritte.push(gross(satz));
  }
  for (const g of ['Salz', 'Pfeffer', 'Muskat']) if (!namen.has(g.toLowerCase()) && schritte.some(s => re(`${A}${g}${Z}`, 'u').test(s))) dazu(g, g);
  return { zutaten, schritte };
}
root.stichpunkte = stichpunkte;
if (typeof module !== 'undefined') module.exports = stichpunkte;
})(globalThis);
