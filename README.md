# Circus Below

Ego-Horrorspiel für den Browser, zuerst fürs Handy. Unter einem Zirkus liegt ein verlassener Keller, und darin steht Litze.

## Stand v0.2.0
- Neun graue Räume mit Decke und Licht, neun Türen, ein offener Durchgang, ein Kriechgang. Texturen und Möbel kommen später.
- Gehen, rennen (Ausdauer), kriechen. Die Hand kommt nur zum Greifen ins Bild, Beine beim Blick nach unten, vier Dinge zum Einstecken (drei Taschen, Antippen legt ab).
- Litze steht in der Hinterbühne, bewegt sich im Stand und tut alle ~20 Sekunden etwas. Wer hineinläuft, erlebt den ersten Jumpscare und danach das Nachspiel am Boden (`src/ende.js`, Blut in `src/blut.js`).

## Steuerung am Handy
- Links ziehen: laufen. Weit nach vorn über den Ring: rennen. Rechts ziehen: umsehen.
- Fadenkreuz auf die Tür: Hand-Knopf antippen öffnet oder schließt. Halten und wischen (runter = her, hoch = weg) oder dabei gehen zieht und drückt sie von Hand. Losgelassen bleibt sie an einem hängen. Im Rennen fliegt sie auf.
- Quer halten. Mit gesperrter Drehung legt sich das Spiel von selbst quer.
- Am Rechner zum Testen: WASD, Umschalt, C, linke Maustaste halten und ziehen, P.

## Technik
- Statische Seite ohne Build-Schritt, nur relative Pfade. three.js r187, eigene Kollision, Töne per Code (`src/ton.js`).
- `assets/plan.json` ist die einzige Quelle für Räume, Türen, Lampen, Startpunkte. `src/raum.js` macht daraus Wände, `werkzeug/welt.py` Geometrie und Licht.
- `src/tuer.js` Türphysik, `src/spieler.js` Laufen, `src/koerper.js` Hand und Beine, `src/litze.js` Standbild und Regungen, `ansicht.html` 3D-Ansicht der Figur.
- **Neuer Jumpscare:** Eintrag in `JUMPSCARES` (`src/jumpscares.js`) dazuschreiben, die Auswahl läuft von selbst.
- Alle Importe tragen dieselbe `?v=`, beim Hochzählen überall ändern (`src/`, `index.html`, `ansicht.html`).

## Werkzeuge (nur zum Ändern nötig)
Python 3.13 mit bpy 5.3, numpy, Pillow, scipy, scikit-image.

| Was | Befehl |
|---|---|
| Figur, Hand, Beine, Dinge | `python werkzeug/formen.py -- assets [litze hand beine dinge wunde]` |
| Räume und Licht (nach jeder Änderung am Plan) | `python werkzeug/welt.py -- assets 300`, dauert etwa 14 Minuten |
| Oberflächen für später | `python werkzeug/texturen.py assets [beton …]` |
| Vorschau-Ordner | `python werkzeug/vorschau.py /tmp/vorschau` |
| Prüfung Türen und Laufen | `node werkzeug/pruefen.mjs` |

Lokal: `python -m http.server`, dann `http://localhost:8000/`. Lizenz three.js: `vendor/LIZENZ-three.txt` (MIT).
