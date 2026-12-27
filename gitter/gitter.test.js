// Ausführen: cd gitter && node --test
const test = require('node:test'), { equal, ok, deepEqual } = require('node:assert').strict, G = require('./gitter.js'), R = require('./raetsel.js');
const woerter = new Set(require('fs').readFileSync(__dirname + '/werkzeug/woerter.txt', 'utf8').split('\n'));

test('Gitter wird in Plätze zerlegt', () => {
  const r = G.lies('HUT|A..|LOB');
  deepEqual(r.plaetze.map(p => [p.wort, p.quer]), [['HUT', true], ['LOB', true], ['HAL', false]]);
  deepEqual(r.an[0], [0, 2]);
});
test('Mehrdeutiges Rätsel wird erkannt, ein Buchstabe macht es eindeutig', () => {
  const r = G.lies('HUT|...|ROT');
  equal(G.loese(r).loesungen.length, 2);
  equal(G.loese(r, [], [0]).loesungen.length, 1);
});
for (const [stufe, liste] of Object.entries(R)) test(`${stufe}: 100 Rätsel, jedes mit genau einer Lösung`, () => {
  equal(liste.length, 100); equal(new Set(liste.map(l => l[0])).size, 100);
  liste.forEach(([text, fest, buch], n) => {
    const r = G.lies(text), w = r.plaetze.map(p => p.wort), e = G.loese(r, fest, buch, 5000);
    ok(e.fertig, `${n + 1} nicht fertig geprüft`); equal(e.loesungen.length, 1, `${n + 1} nicht eindeutig`); deepEqual(e.loesungen[0], w);
    equal(new Set(w).size, w.length, `${n + 1} doppeltes Wort`); w.forEach(x => ok(woerter.has(x), x));
    ok(buch.every(f => r.zeichen[f] !== '.'));
  });
});
