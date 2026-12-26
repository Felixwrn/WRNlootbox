// ============================================================
//  WRN LOOTBOX – hier stellst du alles ein.
//  Nach dem Speichern in OBS: Rechtsklick auf die Quelle >
//  Eigenschaften > "Cache der aktuellen Seite aktualisieren".
// ============================================================
window.LOOTBOX_CONFIG = {
  // Dein Twitch-Kanalname (so wie in twitch.tv/NAME)
  kanal: "felixwrn",

  // Wer gewinnt bei verschenkten Subs? "schenker" oder "beschenkter"
  // Es wird immer einmal pro verschenktem Sub gespinnt.
  geschenkGewinner: "schenker",

  // Wo die Lootbox erscheint: "oben", "mitte" oder "unten"
  position: "mitte",

  // Lautstärke von 0 (aus) bis 1
  lautstaerke: 0.4,

  // Dauer in Sekunden
  spinDauer: 7,
  gewinnAnzeige: 3,
  // Wenn mehr als 3 Spins warten (z. B. Gift-Bombe), geht es schneller:
  spinDauerSchnell: 3,
  gewinnAnzeigeSchnell: 1.5,

  // Los-Topf: Wer die Zahl in den Chat schreibt, ist dabei. Starten im Chat:
  //   !topf 42 VIP für eine Woche   (Zahl und Preis)
  //   !topfziehen                   (Gewinner ziehen)
  //   !topfstop                     (abbrechen)
  losTopf: {
    // true = Lose zählen nur, solange im Chat der Follower-Modus an ist
    // (Chat-Befehl /followers). false = jeder darf mitmachen.
    nurFollower: true,
    // Zahl, wenn du beim Starten keine angibst
    zahl: 999,
    // Preis, wenn du beim Starten keinen angibst. Leer lassen ("") = der
    // Gewinner bekommt automatisch einen Lootbox-Spin.
    preis: "",
    // Ecke der Anzeige: "oben-links", "oben-rechts", "unten-links", "unten-rechts"
    position: "oben-rechts",
  },

  // Seltenheiten: Name und Farbe
  seltenheiten: {
    gewoehnlich: { name: "Gewöhnlich", farbe: "#a9b0b8" },
    selten:      { name: "Selten",     farbe: "#38a8ff" },
    episch:      { name: "Episch",     farbe: "#e052ff" },
    legendaer:   { name: "Legendär",   farbe: "#ff7b00" },
    mythisch:    { name: "Mythisch",   farbe: "#ffc800" }
  },

  // Preise. "chance" ist ein Gewicht: höher = kommt öfter.
  // Hier ergeben alle zusammen 100, also ist jede Zahl gleich Prozent.
  // "icon" ist ein Emoji oder ein Bild aus diesem Ordner, z. B. "bilder/hut.png"
  preise: [
    { name: "Hydrate!",                 icon: "💧", seltenheit: "gewoehnlich", chance: 20 },
    { name: "10 Kniebeugen",            icon: "🏋️", seltenheit: "gewoehnlich", chance: 18 },
    { name: "Shoutout",                 icon: "📣", seltenheit: "gewoehnlich", chance: 18 },
    { name: "Song wünschen",            icon: "🎵", seltenheit: "selten",      chance: 13 },
    { name: "5 Minuten Akzent",         icon: "🎭", seltenheit: "selten",      chance: 12 },
    { name: "Frag mich alles",          icon: "❓", seltenheit: "selten",      chance: 8 },
    { name: "Runde mit Felix",          icon: "🎮", seltenheit: "episch",      chance: 5 },
    { name: "Challenge bestimmen",      icon: "🔥", seltenheit: "episch",      chance: 4 },
    { name: "Nächstes Spiel bestimmen", icon: "👑", seltenheit: "legendaer",   chance: 2 },
    // Deaktiviert. Zum Aktivieren die zwei Striche am Zeilenanfang entfernen:
    // { name: "1 Monat ",                 icon: "🗓️",  seltenheit: "mythisch",    chance: 1 },
  ],
};
