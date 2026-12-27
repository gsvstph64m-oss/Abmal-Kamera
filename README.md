# Abmal-Kamera

- `/` – Abmal-Kamera
- `/rezepte/` – Rezeptalbum: Rezept einsprechen, Stichpunkte prüfen, Foto machen, Namen geben, im Album ablegen

- `/vorrat/` – Vorräte: Bestand mit Mindestmenge, Lagerort und Haltbarkeit; was fehlt, kommt von selbst auf die Einkaufsliste, anderes von Hand oder per Sprache. Abhaken füllt den Vorrat auf. Die Daten liegen nur auf dem Gerät.

- `/gitter/` – Gitterrätsel: 400 Rätsel in vier Stufen (Leicht, Mittel, Schwer, Experte), jedes mit genau einer Lösung. Neu erzeugen: `node gitter/werkzeug/erzeugen.js`. Der Spielstand liegt nur auf dem Gerät und hängt an der Rätselnummer.
  Wortliste: Häufigkeiten aus [wordfreq](https://github.com/rspeer/wordfreq) (CC BY-SA 4.0), Schreibweise geprüft mit igerman98.

Tests: `cd rezepte && node --test`, `cd vorrat && node --test` und `cd gitter && node --test`
