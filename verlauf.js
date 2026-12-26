(function () {
  "use strict";
  const Core = window.LootCore;
  const cfg = window.LOOTBOX_CONFIG;
  const $ = (id) => document.getElementById(id);

  function showMessage(text) {
    $("message").textContent = text;
    $("message").hidden = !text;
  }
  const problem = Core.configError(cfg);
  if (problem) return showMessage(problem);

  const channel = cfg.kanal.toLowerCase();
  // "wins" schreibt das Overlay, "log" nur diese Seite.
  // So überschreiben sich beide nicht, wenn sie denselben Speicher nutzen.
  const key = (name) => `wrnlootbox.${channel}.${name}`;
  function load(name) {
    try {
      const list = JSON.parse(localStorage.getItem(key(name)));
      return Array.isArray(list)
        ? list.filter((e) => e && e.prize && Core.rarityOf(e.prize, cfg)) : [];
    } catch { return []; }
  }
  let log = load("log");

  // Der Gewinn steht mit dem Sub schon fest. Damit die Seite nichts verrät,
  // erscheint er erst, wenn das Overlay ungefähr mit dem Spin fertig ist.
  const seconds = (name, fallback) => (cfg[name] > 0 ? cfg[name] : fallback) * 1000;
  function finishTime() {
    const now = Date.now();
    const waiting = log.filter((e) => e.at > now);
    const start = Math.max(now, ...waiting.map((e) => e.at));
    return start + (waiting.length >= 3
      ? seconds("spinDauerSchnell", 3) + seconds("gewinnAnzeigeSchnell", 2.5) + 600
      : seconds("spinDauer", 7) + seconds("gewinnAnzeige", 6) + 2400);
  }

  // Fehlen Lose (Seite zu spät geöffnet oder Verbindung kurz weg), könnte ein
  // falscher Gewinner herauskommen. Dann lieber keinen Los-Topf eintragen.
  let raffle = Core.createRaffle(cfg);
  // Gleicher Schalter wie im Overlay (!lootaus / !lootan)
  let enabled = true;
  try { enabled = !(JSON.parse(localStorage.getItem(key("aus"))) || [])[0]; } catch { /* dann eben an */ }

  function onMessage(msg) {
    const event = raffle.handle(msg);
    if (event && event.draw) {
      const win = Core.raffleWin(event.draw);
      return add(win || Core.raffleSpin(event.draw), win && win.prize, win ? 1 : 2);
    }
    const command = Core.commandFromChat(msg);
    if (command && command.type === "enable") {
      enabled = command.on;
      try { localStorage.setItem(key("aus"), JSON.stringify(enabled ? [] : [true])); } catch { /* ohne Speicher weiter */ }
      return;
    }
    add(Core.spinFromMessage(msg, cfg, enabled));
  }
  // spins: 2 = erst die Ziehung, dann noch die Lootbox abwarten
  function add(entry, prize, spins = 1) {
    if (!entry || !entry.id || log.some((e) => e.id === entry.id)) return;
    prize ||= Core.pickPrize(cfg.preise, Core.hashToUnit(entry.id));
    const at = finishTime() + (spins - 1) * (seconds("spinDauer", 7) + seconds("gewinnAnzeige", 6) + 2400);
    log = [{ id: entry.id, name: entry.name, prize, at }, ...log].slice(0, 500);
    try { localStorage.setItem(key("log"), JSON.stringify(log)); } catch { /* ohne Speicher weiter */ }
    render();
  }

  const clock = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" });
  const day = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit" });
  function when(at) {
    const date = new Date(at);
    const today = date.toDateString() === new Date().toDateString();
    return `${today ? "" : day.format(date) + " "}${clock.format(date)} Uhr`;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text || "";
    return node;
  }
  function row(win) {
    const rarity = Core.rarityOf(win.prize, cfg);
    const li = document.createElement("li");
    li.style.setProperty("--c", rarity.farbe);
    const icon = el("div", "icon");
    const source = win.prize.icon || "🎁";
    if (/\.(png|jpe?g|gif|webp|svg)$/i.test(source)) {
      const img = document.createElement("img");
      img.src = source;
      img.alt = "";
      icon.append(img);
    } else {
      icon.textContent = source;
    }
    const main = document.createElement("div");
    main.append(el("span", "name", win.name), el("span", "prize", win.prize.name));
    const side = el("div", "side");
    side.append(el("span", "rarity", rarity.name), el("time", "", when(win.at)));
    li.append(icon, main, side);
    return li;
  }

  let shown = null;
  function render() {
    const now = Date.now();
    const byId = new Map(log.filter((e) => e.at <= now).map((e) => [e.id, e]));
    for (const win of load("wins")) byId.set(win.id, win); // Overlay hat Vorrang
    const query = $("search").value.trim().toLowerCase();
    const wins = [...byId.values()]
      .filter((w) => w.name.toLowerCase().includes(query))
      .sort((a, b) => b.at - a.at);
    const state = JSON.stringify([query, new Date().toDateString(), wins.map((w) => [w.id, w.at])]);
    if (state === shown) return;
    shown = state;
    $("list").replaceChildren(...wins.map(row));
    showMessage(wins.length ? ""
      : byId.size ? "Kein Gewinn für diesen Namen."
      : "Noch keine Gewinne. Lass die Seite während des Streams offen, dann erscheint hier jeder Gewinn nach dem Spin.");
  }

  $("search").addEventListener("input", render);
  setInterval(render, 1000);
  render();
  window.LootChat.connect(channel, { onMessage, onDisconnect: () => { raffle = Core.createRaffle(cfg); },
    onStatus: (text) => { $("status").textContent = text; } });
})();
