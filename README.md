# Circus Below

Ego-Horrorspiel für den Browser, zuerst fürs Handy. Man wacht im Keller eines verrammelten Wohnhauses auf, und Litze läuft darin frei herum.

## Stand v0.3.0
- Haus mit Keller, Erdgeschoss und Obergeschoss: 20 Räume, 18 Türen, zwei Treppen, Kriechgang, Wäscheschacht, 109 Möbel. Licht vorberechnet, Taschenlampe.
- Ausbruch: Die Haustür hat vier Sperren (Schloss, zwei Bretter, Kette, elektrischer Riegel). Dafür braucht es Haustürschlüssel, Brecheisen, Bolzenschneider und Sicherung; zwei Dinge liegen in der Truhe (kleiner Schlüssel) und im Safe (Zahl vom Zettel, jedes Mal neu). Fünf feste Verteilungen.
- Litze streift, hört (Lautstärke und Entfernung), sucht ungefähr an der Stelle, sieht nur in direkter Sichtlinie und jagt. Unter Betten und Tischen ist man fast sicher. Wer gefasst wird, wacht wieder im Keller auf, die Taschen bleiben am Ort liegen. Versuche je Stufe: 5, 4 oder 3.
- Drei Jumpscares, danach das Nachspiel am Boden (`src/ende.js`, Blut in `src/blut.js`).
- Knopf oben links: Tempo und Sinne des Gegners (auch ganz ohne), eigenes Lauftempo, Umsehen, Helligkeit, Ton, Blitze, Wackeln.

## Steuerung am Handy
- Links ziehen: laufen. Weit nach vorn über den Ring: rennen. Rechts ziehen: umsehen.
- Fadenkreuz auf die Tür: Hand-Knopf antippen öffnet oder schließt. Halten und wischen (runter = her, hoch = weg) oder dabei gehen zieht und drückt sie von Hand. Losgelassen bleibt sie an einem hängen. Im Rennen fliegt sie auf.
- Hand-Knopf bei Schlössern, Brettern und Kette halten, bis es geschafft ist. Lampen-Knopf: Taschenlampe (er sieht sie weiter).
- Quer halten. Mit gesperrter Drehung legt sich das Spiel von selbst quer.
- Am Rechner zum Testen: WASD, Umschalt, C, F (Lampe), linke Maustaste halten und ziehen, P.

## Technik
- Statische Seite ohne Build-Schritt, nur relative Pfade. three.js r187, eigene Kollision, Töne per Code (`src/ton.js`).
- `assets/plan.json` (aus `werkzeug/plan.py`) ist die einzige Quelle für Räume, Türen, Möbel, Lampen, Fundorte, Startpunkte. `src/raum.js` macht daraus Wände und Sichtlinien, `src/wege.js` das Wegenetz, `werkzeug/welt.py` mit `werkzeug/moebel.py` Geometrie und Licht, `src/haus.js` zeigt es je Stockwerk.
- `src/tuer.js` Türphysik, `src/spieler.js` Laufen, `src/koerper.js` Hand und Beine, `src/litze.js` Bewegung der Figur, `src/jaeger.js` ihr Verhalten (Stufen in `STUFEN`), `src/ausbruch.js` Sperren, Truhe, Safe, `ansicht.html` 3D-Ansicht der Figur.
- **Neuer Jumpscare:** Eintrag in `JUMPSCARES` (`src/jumpscares.js`) dazuschreiben, die Auswahl läuft von selbst.
- Alle Importe tragen dieselbe `?v=`, beim Hochzählen überall ändern (`src/`, `index.html`, `ansicht.html`).

## Werkzeuge (nur zum Ändern nötig)
Python 3.13 mit bpy 5.3, numpy, Pillow, scipy, scikit-image.

| Was | Befehl |
|---|---|
| Figur, Hand, Beine, Dinge | `python werkzeug/formen.py -- assets [litze hand beine dinge wunde]` |
| Plan (Räume, Möbel, Fundorte) | `python werkzeug/plan.py` |
| Haus und Licht (nach jeder Änderung am Plan) | `python werkzeug/welt.py -- assets 160 2048`, dauert etwa 30 Minuten, zum Probieren `24 1024` |
| Oberflächen | `python werkzeug/texturen.py assets [dielen …]` |
| Vorschau-Ordner | `python werkzeug/vorschau.py /tmp/vorschau` |
| Prüfung Türen, Laufen, Ausbruch, Verfolger | `node werkzeug/pruefen.mjs` |

Lokal: `python -m http.server`, dann `http://localhost:8000/`. Lizenz three.js: `vendor/LIZENZ-three.txt` (MIT).
