// Ausführen: cd vorrat && node --test
const test = require('node:test'), { deepEqual, equal } = require('node:assert').strict, V = require('./vorrat.js');
const l = (text, ...soll) => test(`lies: ${text}`, () => deepEqual(V.lies(text).map(f => [f.name, f.menge, f.einheit, f.ort]), soll.map(s => [...s, null, null, null].slice(0, 4))));
const mit = (...a) => ({ ...V.leer(), vorrat: a.map(x => V.artikel({ ...x, posten: (x.posten || []).map(([menge, bis = null]) => ({ id: V.neueId(), menge, bis })) })) });
const liste = d => V.offen(d).map(z => [z.name, z.menge]);

l('Milch', ['Milch']);
l('3 Dosen Tomaten, 2 Liter Milch und Butter', ['Tomaten', 3, 'Dose'], ['Milch', 2, 'l'], ['Butter']);
l('drei Dosen Tomaten zwei Liter Milch eine Packung Nudeln', ['Tomaten', 3, 'Dose'], ['Milch', 2, 'l'], ['Nudeln', 1, 'Packung']);
l('1,5 Liter Milch, 500g Mehl', ['Milch', 1.5, 'l'], ['Mehl', 500, 'g']);
l('ein halbes Kilo Hackfleisch', ['Hackfleisch', .5, 'kg']);
l('ein Pfund Kaffee', ['Kaffee', .5, 'kg']);
l('Milch 2 Liter', ['Milch', 2, 'l']);
l('Eier 10, Brot', ['Eier', 10], ['Brot']);
l('Mehl Type 405', ['Mehl Type 405']);
l('Mehl 405', ['Mehl 405']);
l('Milch 3,5%', ['Milch 3,5%']);
l('2x Joghurt', ['Joghurt', 2, 'Stück']);
l('Ich brauche noch 6 Eier und bitte Käse kaufen', ['Eier', 6], ['Käse']);
l('2 Liter Milch und Butter in den Kühlschrank', ['Milch', 2, 'l', 'Kühlschrank'], ['Butter', null, null, 'Kühlschrank']);
l('im Keller 6 Flaschen Wasser und Kartoffeln', ['Wasser', 6, 'Flasche', 'Keller'], ['Kartoffeln', null, null, 'Keller']);
l('Pizza in die Gefriertruhe, Reis', ['Pizza', null, null, 'Gefrierfach'], ['Reis']);
l('gemahlene Mandeln\nBackpapier', ['Gemahlene Mandeln'], ['Backpapier']);
l('  , und ', );

test('Einzahl und Mehrzahl sind dasselbe', () => {
  for (const [a, b] of [['Tomate', 'Tomaten'], ['Ei', 'Eier'], ['Äpfel', 'Apfel'], ['nudel', 'Nudeln']]) equal(V.stamm(a), V.stamm(b));
  for (const [a, b] of [['Eis', 'Eier'], ['Reis', 'Reiswaffeln'], ['Milch', 'Buttermilch']]) equal(V.stamm(a) === V.stamm(b), false);
});
test('unter Mindestmenge kommt nur die fehlende Menge auf die Liste', () => {
  const d = mit({ name: 'Nudeln', min: 2, posten: [[1]] }, { name: 'Reis', min: 1, posten: [[1]] }, { name: 'Curry', min: 0 });
  deepEqual(liste(d), [['Nudeln', 1]]);
  V.raus(d.vorrat[1], 1); deepEqual(liste(d), [['Nudeln', 1], ['Reis', 1]]);
});
test('Verbrauch nimmt zuerst das älteste Datum', () => {
  const d = mit({ name: 'Joghurt', posten: [[2], [2, '2027-02-01'], [1, '2027-01-05']] }), a = d.vorrat[0];
  V.raus(a, 2); deepEqual(a.posten.map(p => [p.menge, p.bis]), [[1, '2027-02-01'], [2, null]]);
  V.raus(a, 99); equal(V.bestand(a), 0);
});
test('Abhaken füllt auf, Zurücklegen macht es rückgängig', () => {
  const d = mit({ name: 'Nudeln', min: 3, posten: [[1, '2027-05-01']] }), a = d.vorrat[0];
  V.abhaken(d, a.id); equal(V.bestand(a), 3); deepEqual(liste(d), []); equal(d.korb[0].menge, 2);
  V.zuruecklegen(d, d.korb[0].id); equal(V.bestand(a), 1); deepEqual(liste(d), [['Nudeln', 2]]); equal(d.korb.length, 0);
});
test('Manuelles ohne Vorrat verschwindet beim Abhaken', () => {
  const d = mit(); V.notieren(d, V.lies('Geschenkpapier, 2 Kerzen')); deepEqual(liste(d), [['Geschenkpapier', null], ['Kerzen', 2]]);
  V.abhaken(d, d.extra[0].id); equal(d.vorrat.length, 0); deepEqual(liste(d), [['Kerzen', 2]]);
  V.zuruecklegen(d, d.korb[0].id); equal(liste(d).length, 2);
});
test('Manuell Notiertes hängt sich an den Vorrat', () => {
  const d = mit({ name: 'Milch', einheit: 'l', min: 1, posten: [[2]] }), a = d.vorrat[0];
  V.notieren(d, V.lies('500 ml Milch')); deepEqual(liste(d), [['Milch', .5]]); equal(d.extra.length, 0);
  V.notieren(d, V.lies('3 Milch')); deepEqual(liste(d), [['Milch', 3]]);
  V.abhaken(d, a.id); equal(V.bestand(a), 5); deepEqual(liste(d), []);
});
test('Doppelt notiert steht nur einmal da', () => {
  const d = mit(); V.notieren(d, V.lies('Kerze')); V.notieren(d, V.lies('4 Kerzen')); deepEqual(liste(d), [['Kerze', 4]]);
});
test('„Diesmal nicht" gilt, bis der Bestand weiter sinkt', () => {
  const d = mit({ name: 'Reis', min: 2, posten: [[1]] }), a = d.vorrat[0];
  V.mengeSetzen(d, a.id, 0); deepEqual(liste(d), []);
  V.raus(a, 1); deepEqual(liste(d), [['Reis', 2]]);
});
test('Einlagern erhöht Bekanntes und legt Neues an', () => {
  const d = mit({ name: 'Tomaten', einheit: 'Dose', posten: [[1]] }), r = V.einlagern(d, V.lies('2 Dosen Tomaten, 500 g Mehl, Butter in den Kühlschrank'));
  deepEqual(r.map(x => x.neu), [false, true, true]);
  deepEqual(d.vorrat.map(a => [a.name, V.bestand(a), a.einheit, a.min]), [['Tomaten', 3, 'Dose', 1], ['Mehl', 500, 'g', 100], ['Butter', 1, 'Stück', 1]]);
  V.einlagern(d, V.lies('1 kg Mehl')); equal(V.bestand(d.vorrat[1]), 1500);
});
test('Bald ablaufend, auch über Zeitumstellung und Jahreswechsel', () => {
  const d = mit({ name: 'Quark', posten: [[1, '2027-01-02'], [1, '2027-03-01']] }, { name: 'Alt', posten: [[1, '2026-12-25']] });
  deepEqual(V.bald(d, 7, '2026-12-27').map(b => [b.artikel.name, b.tage]), [['Alt', -2], ['Quark', 6]]);
  equal(V.tageBis('2027-03-29', '2027-03-27'), 2);
});
test('Mengen anzeigen', () => {
  deepEqual([V.mengeText(1, 'Dose'), V.mengeText(2, 'Dose'), V.mengeText(1.5, 'l'), V.mengeText(3, 'Stück'), V.mengeText(3, null)], ['1 Dose', '2 Dosen', '1,5 l', '3', '3']);
  deepEqual(['1,5', '2', '', 'x', '-1'].map(V.zahlLesen), [1.5, 2, null, null, null]);
});
