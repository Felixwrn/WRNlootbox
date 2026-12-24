# WRN Lootbox

Lootbox-Overlay für die Twitch-Streams von Felixwrn. Jeder Sub öffnet automatisch
eine Lootbox und spinnt genau einmal. Mehrere Subs werden nacheinander abgearbeitet.

Kein Login, kein Server, keine Installation: Das Overlay liest den öffentlichen Chat mit.

## In OBS einrichten

1. Repo als ZIP herunterladen und entpacken.
2. In OBS: Quellen > **+** > **Browser**.
3. **Lokale Datei** anhaken und `index.html` auswählen.
4. Breite **1920**, Höhe **1080**.
5. **„Quelle herunterfahren, wenn nicht sichtbar"** und **„Browser aktualisieren, wenn Szene aktiv wird"** ausgeschaltet lassen, sonst gehen Subs verloren.
6. Im Chat `!loottest` schreiben, dann läuft ein Test-Spin.

Für mehrere Szenen dieselbe Quelle wiederverwenden („Vorhandene hinzufügen").
Ohne OBS testen: `index.html` im Browser öffnen und `?test` an die Adresse hängen.

## Anpassen

Alles steht in [`config.js`](config.js): Kanal, Preise, Chancen, Farben, Position, Lautstärke, Dauer.

## Letzte Gewinne ansehen

`verlauf.html` zeigt die Gewinne mit Uhrzeit und Namenssuche. Es gibt zwei Wege:

- **Im normalen Browser:** Datei doppelklicken und während des Streams offen lassen.
  Die Seite liest den Chat selbst mit und kommt auf dieselben Gewinne wie das Overlay.
  Sie kennt nur Subs, die ankommen, während sie offen ist, und merkt sie sich danach.
- **In OBS:** `verlauf.html` als zweite Browser-Quelle (lokale Datei) anlegen, mit dem Auge
  ausblenden und per Rechtsklick > **Interagieren** öffnen. Dort sieht sie auch die
  Gewinne, die das Overlay schon gespeichert hat.

Nach Änderungen an `config.js` Overlay **und** Verlauf neu laden, sonst zeigen sie
unterschiedliche Gewinne an.

## Was zählt als Sub?

| Ereignis | Spins |
| --- | --- |
| Neuer Sub (auch Prime) | 1 |
| Resub | 1, sobald die Person ihn im Chat teilt |
| Verschenkte Subs | 1 pro Sub, standardmäßig für den Schenker |

Automatische Verlängerungen, die niemand im Chat teilt, sind dort nicht sichtbar.
Dasselbe gilt für Subs, während OBS geschlossen ist. Dafür gibt es `!loot Name`.

## Chat-Befehle (nur Streamer und Mods)

| Befehl | Wirkung |
| --- | --- |
| `!loot Name` | Ein echter Spin für diese Person |
| `!loottest` | Test-Spin, landet nicht im Verlauf |
| `!lootskip` | Aktuellen Spin überspringen, der Gewinn zählt trotzdem |
| `!lootverlauf` | Die letzten 10 Gewinne einblenden |

## Tests

`node --test`
