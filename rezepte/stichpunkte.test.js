// Ausführen: cd rezepte && node --test
const test = require('node:test'), { deepEqual } = require('node:assert').strict, s = require('./stichpunkte.js');
const t = (name, text, zutaten, schritte) => test(name, () => deepEqual(s(text), { zutaten, schritte }));

t('mit Satzzeichen', 'Man braucht 200 Gramm Mehl, 3 Eier, 400 ml Milch und eine Prise Salz. Zuerst das Mehl mit den Eiern verrühren. Dann die Milch dazugeben und 10 Minuten ruhen lassen. Zum Schluss in einer Pfanne ausbacken.',
  ['200 g Mehl', '3 Eier', '400 ml Milch', '1 Prise Salz'],
  ['Das Mehl mit den Eiern verrühren', 'Die Milch dazugeben und 10 Minuten ruhen lassen', 'In einer Pfanne ausbacken']);
t('ohne Satzzeichen', 'man braucht 200 g Mehl 3 Eier und 400 ml Milch zuerst das Mehl mit den Eiern verrühren dann die Milch langsam dazugeben und danach alles in der Pfanne ausbacken',
  ['200 g Mehl', '3 Eier', '400 ml Milch'],
  ['Das Mehl mit den Eiern verrühren', 'Die Milch langsam dazugeben', 'Alles in der Pfanne ausbacken']);
t('Mengen im Arbeitsschritt', 'Eine Zwiebel und zwei Zehen Knoblauch schneiden, in 2 EL Olivenöl anbraten, bis sie glasig sind. Mit Salz und Pfeffer würzen.',
  ['1 Zwiebel', '2 Zehen Knoblauch', '2 EL Olivenöl', 'Salz', 'Pfeffer'],
  ['Eine Zwiebel und zwei Zehen Knoblauch schneiden', 'In 2 EL Olivenöl anbraten, bis sie glasig sind', 'Mit Salz und Pfeffer würzen']);
t('Zeit, Grad und Geschirr sind keine Zutaten', 'Den Teig in eine Schüssel geben. Bei 180 Grad 25 Minuten im Ofen backen.', [],
  ['Den Teig in eine Schüssel geben', 'Bei 180 Grad 25 Minuten im Ofen backen']);
t('Portionen, Brüche, Bereiche, Adjektive', 'Für vier Personen. Ich nehme einen halben Liter Brühe, 1,5 kg Kartoffeln, 2 bis 3 rote Paprika und etwas gemahlenen Kümmel.',
  ['Für 4 Personen', '½ l Brühe', '1,5 kg Kartoffeln', '2–3 rote Paprika', 'etwas gemahlenen Kümmel'], []);
t('Aufzählung ohne Mengen', 'Wir brauchen Mehl, Eier und braunen Zucker.', ['Mehl', 'Eier', 'braunen Zucker'], []);
t('„wir"-Sätze bleiben ganz', 'Wir schneiden die Zwiebeln in Würfel und dann geben wir die Butter in den Topf', [],
  ['Wir schneiden die Zwiebeln in Würfel', 'Dann geben wir die Butter in den Topf']);
t('Wenn-dann bleibt zusammen', 'Wenn der Teig aufgegangen ist, dann die Brötchen formen.', [], ['Wenn der Teig aufgegangen ist, dann die Brötchen formen']);
t('zwei Schritte ohne Satzzeichen', 'die Zwiebeln klein schneiden die Butter im Topf schmelzen', [], ['Die Zwiebeln klein schneiden', 'Die Butter im Topf schmelzen']);
t('Verb am Satzanfang', 'als erstes brate ich das Hackfleisch in der Pfanne an dann kommen die Zwiebeln dazu', [], ['Zuerst brate ich das Hackfleisch in der Pfanne an', 'Dann kommen die Zwiebeln dazu']);
t('leer', '  ähm ', [], []);
