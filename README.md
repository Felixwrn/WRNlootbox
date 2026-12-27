# WRN Lootbox

Lootbox-Overlay für die Twitch-Streams von Felixwrn. Jeder Sub öffnet automatisch
eine Lootbox und spinnt genau einmal. Mehrere Subs werden nacheinander abgearbeitet.

Kein Login, kein Server, keine Installation: Das Overlay liest den öffentlichen Chat mit.

## In OBS einrichten

| Seite | Adresse |
| --- | --- |
| Overlay für OBS | https://felixwrn.github.io/WRNlootbox/ |
| Overlay testen | https://felixwrn.github.io/WRNlootbox/?test |
| Letzte Gewinne | https://felixwrn.github.io/WRNlootbox/verlauf.html |

1. In OBS: Quellen > **+** > **Browser**.
2. „Lokale Datei" **nicht** anhaken und als URL die Overlay-Adresse eintragen.
3. Breite **1920**, Höhe **1080**.
4. **„Quelle herunterfahren, wenn nicht sichtbar"** und **„Browser aktualisieren, wenn Szene aktiv wird"** ausgeschaltet lassen, sonst gehen Subs verloren.
5. Im Chat `!loottest` schreiben, dann läuft ein Test-Spin.

Für mehrere Szenen dieselbe Quelle wiederverwenden („Vorhandene hinzufügen").

Nach einer Änderung auf GitHub ein paar Minuten warten, bis Pages sie veröffentlicht hat.
Dann in den Eigenschaften der Quelle „Cache der aktuellen Seite aktualisieren" klicken.

## Anpassen

Alles steht in [`config.js`](config.js): Kanal, Preise, Chancen, Farben, Position, Lautstärke, Dauer.

## Letzte Gewinne ansehen

`verlauf.html` zeigt die Gewinne mit Uhrzeit und Namenssuche. Es gibt zwei Wege:

- **Im normalen Browser:** Adresse öffnen und während des Streams offen lassen.
  Die Seite liest den Chat selbst mit und kommt auf dieselben Gewinne wie das Overlay.
  Sie kennt nur Subs, die ankommen, während sie offen ist, und merkt sie sich danach.
- **In OBS:** die Verlauf-Adresse als zweite Browser-Quelle anlegen, mit dem Auge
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

## Los-Topf

1. Im Chat `/followers` schreiben (Follower-Modus).
2. `!topf 42 VIP für eine Woche` startet den Topf mit der Zahl 42 und dem Preis.
3. Wer genau `42` in den Chat schreibt, ist einmal dabei. Das Overlay zeigt Zahl, Preis und Anzahl der Lose.
4. `!topfziehen` schließt den Topf und lost den Gewinner aus. Noch einmal `!topfziehen` zieht jemand anderen.
5. Mit `/followersoff` den Follower-Modus wieder ausschalten.

Ohne Preis (`!topf 42`) gewinnt man einen Lootbox-Spin. Ohne Zahl gilt die aus `config.js`.
Der Streamer selbst kommt nicht in den Topf.

Der Chat verrät nicht, wer folgt. Deshalb zählen Lose nur bei eingeschaltetem Follower-Modus,
dann lässt Twitch selbst nur Follower schreiben. Ausnahmen, die Twitch dort macht (z. B. Mods),
kann das Overlay nicht erkennen. Mit `nurFollower: false` in `config.js` darf jeder mitmachen.

Die Verlauf-Seite im normalen Browser trägt einen Los-Topf nur ein, wenn sie von Anfang an offen war.

## Chat-Befehle (nur Streamer und Mods)

| Befehl | Wirkung |
| --- | --- |
| `!loot Name` | Ein echter Spin für diese Person |
| `!lootaus` | Lootboxen ausschalten: neue Subs lösen keinen Spin aus |
| `!lootan` | Lootboxen wieder einschalten |
| `!loottest` | Test-Spin, landet nicht im Verlauf |
| `!lootskip` | Aktuellen Spin überspringen, der Gewinn zählt trotzdem |
| `!lootverlauf` | Die letzten 10 Gewinne einblenden |
| `!topf Zahl Preis` | Los-Topf starten |
| `!topfziehen` | Gewinner ziehen |
| `!topfstop` | Los-Topf ohne Ziehung abbrechen |

Nach `!lootaus` laufen schon wartende Spins noch zu Ende. Subs aus dieser Zeit werden später nicht
nachgeholt. `!loot Name`, `!loottest` und der Los-Topf funktionieren weiter. Der Schalter bleibt auch
nach einem Neustart von OBS so. War die Verlauf-Seite beim Umschalten nicht offen, den Befehl einfach
noch einmal schreiben, sonst zeigt sie falsche Gewinne an.

## Facecam-Rahmen

`https://felixwrn.github.io/WRNlootbox/facecam.html` als Browserquelle mit Breite 664 und Höhe 384
anlegen und über die Kamera ziehen. Die Kamera auf 640 × 360 stellen und 12 Pixel nach rechts und
unten versetzen, dann verschwinden ihre Ecken unter dem Rand. Andere Größen gehen auch, der Rahmen
passt sich der Quelle an. `?name=Text` ändert das Namensschild, `?name=` blendet es aus.

## Szenen

Browserquellen mit Breite 1920 und Höhe 1080:

| Szene | Adresse |
| --- | --- |
| Start | `https://felixwrn.github.io/WRNlootbox/szene.html?szene=start` |
| Pause | `https://felixwrn.github.io/WRNlootbox/szene.html?szene=pause` |
| Verbindung unterbrochen | `https://felixwrn.github.io/WRNlootbox/szene.html?szene=unterbrochen` |
| Ende | `https://felixwrn.github.io/WRNlootbox/szene.html?szene=ende` |
| Just Chatting | `https://felixwrn.github.io/WRNlootbox/szene.html?szene=chatting` |
| Podcast | `https://felixwrn.github.io/WRNlootbox/szene.html?szene=podcast` |
| Gaming | `https://felixwrn.github.io/WRNlootbox/szene.html?szene=gaming` |

Die Kamera liegt bei Just Chatting, Podcast und Gaming **unter** der Browserquelle:

| Szene | Position | Größe |
| --- | --- | --- |
| Just Chatting | 72 / 72 | 1280 × 720 |
| Podcast, du (links) | 60 / 136 | 864 × 486 |
| Podcast, Gast (rechts) | 996 / 136 | 864 × 486 |
| Gaming, unten links | 49 / 761 | 480 × 270 |
| Gaming, unten rechts | 1391 / 761 | 480 × 270 |
| Gaming, oben links | 49 / 49 | 480 × 270 |
| Gaming, oben rechts | 1391 / 49 | 480 × 270 |

Zusätze für die Adresse, jeweils mit `&` angehängt:

- `&minuten=10` Countdown ab dem Einblenden (Start: 5 Minuten, `0` = aus; geht auch bei Pause)
- `&um=20:15` Countdown bis zu dieser Uhrzeit
- `&titel=Text` und `&text=Text` eigene Texte
- `&chat=aus` ohne Chat
- `&ecke=unten-rechts` anderer Platz der Kamera bei Gaming (sonst oben links)
- `&gast=Name` Namensschild vom Gast bei Podcast
- `&name=Text` Namensschild am Kamerarahmen, `&name=` blendet es aus

## Tests

`node --test`
