// Logik ohne Browser-Abhängigkeiten (wird auch von den Tests genutzt).
(function (root) {
  "use strict";

  const SUB_IDS = new Set(["sub", "resub"]);
  const GIFT_IDS = new Set(["subgift", "anonsubgift"]);
  const ESCAPES = { s: " ", n: "\n", r: "\r", ":": ";", "\\": "\\" };

  function parseIrc(line) {
    const msg = { tags: {}, prefix: "", command: "", params: [] };
    let rest = line;
    if (rest[0] === "@") {
      const end = rest.indexOf(" ");
      for (const pair of rest.slice(1, end).split(";")) {
        const eq = pair.indexOf("=");
        const key = eq < 0 ? pair : pair.slice(0, eq);
        const value = eq < 0 ? "" : pair.slice(eq + 1);
        msg.tags[key] = value.replace(/\\(.?)/g, (_, c) => ESCAPES[c] ?? c);
      }
      rest = rest.slice(end + 1);
    }
    if (rest[0] === ":") {
      const end = rest.indexOf(" ");
      msg.prefix = rest.slice(1, end);
      rest = rest.slice(end + 1);
    }
    const colon = rest.indexOf(" :");
    const head = colon < 0 ? rest : rest.slice(0, colon);
    const words = head.split(" ").filter(Boolean);
    msg.command = words.shift() || "";
    msg.params = words;
    if (colon >= 0) msg.params.push(rest.slice(colon + 2));
    return msg;
  }

  // USERNOTICE -> { id, name, text } oder null, wenn es kein Sub ist.
  // "submysterygift" wird absichtlich ignoriert: Twitch schickt danach
  // für jeden einzelnen verschenkten Sub noch ein eigenes "subgift".
  function subFromNotice(msg, giftWinner) {
    if (msg.command !== "USERNOTICE") return null;
    const t = msg.tags;
    const kind = t["msg-id"];
    const sender = t["display-name"] || t.login || "Jemand";
    if (SUB_IDS.has(kind)) {
      const months = Number(t["msg-param-cumulative-months"]) || 1;
      const text = kind === "resub" && months > 1
        ? `ist seit ${months} Monaten dabei` : "hat abonniert";
      return { id: t.id, name: sender, text };
    }
    if (GIFT_IDS.has(kind)) {
      const anonymous = kind === "anonsubgift" || t.login === "ananonymousgifter";
      const gifter = anonymous ? "Anonym" : sender;
      const recipient = t["msg-param-recipient-display-name"]
        || t["msg-param-recipient-user-name"] || "Jemand";
      return giftWinner === "beschenkter"
        ? { id: t.id, name: recipient, text: `bekommt einen Sub von ${gifter}` }
        : { id: t.id, name: gifter, text: `schenkt ${recipient} einen Sub` };
    }
    return null;
  }

  // Manche Chat-Programme hängen unsichtbare Zeichen an
  const chatText = (msg) => (msg.params[1] || "").replace(/[\u{E0000}-\u{E007F}]/gu, "").trim();
  // Shared Chat: Nachrichten aus fremden Kanälen nicht beachten
  const fromOtherChannel = (t) => Boolean(t["source-room-id"]) && t["source-room-id"] !== t["room-id"];

  // Chat-Befehle, nur für Streamer und Mods.
  function commandFromChat(msg) {
    if (msg.command !== "PRIVMSG") return null;
    const t = msg.tags;
    if (fromOtherChannel(t)) return null;
    const allowed = t.mod === "1"
      || /(^|,)(broadcaster|moderator|lead_moderator)\//.test(t.badges || "");
    if (!allowed) return null;
    const words = chatText(msg).split(/\s+/);
    switch (words[0].toLowerCase()) {
      case "!loot": {
        const name = (words[1] || "").replace(/^@/, "").slice(0, 25);
        return name ? { type: "spin", id: t.id, name } : null;
      }
      case "!loottest": return { type: "test", id: t.id };
      case "!lootaus": return { type: "enable", on: false };
      case "!lootan": return { type: "enable", on: true };
      case "!lootskip": return { type: "skip" };
      case "!lootverlauf": return { type: "history" };
      case "!topf": {
        const hasNumber = /^\d{1,9}$/.test(words[1] || "");
        return { type: "raffleStart", id: t.id, number: hasNumber ? words[1] : "",
          prize: words.slice(hasNumber ? 2 : 1).join(" ").slice(0, 50) };
      }
      case "!topfziehen": return { type: "raffleDraw", id: t.id };
      case "!topfstop": return { type: "raffleStop" };
      default: return null;
    }
  }

  // Text -> gleichverteilte Zahl in [0, 1). Gleiche ID = gleiches Ergebnis,
  // damit ein Neuladen des Overlays den Gewinn nicht verändert.
  function hashToUnit(text) {
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      a = Math.imul(a ^ c, 2654435761);
      b = Math.imul(b ^ c, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)) / 2 ** 53;
  }

  function pickPrize(prizes, unit) {
    const total = prizes.reduce((sum, p) => sum + p.chance, 0);
    let left = unit * total;
    for (const p of prizes) {
      left -= p.chance;
      if (left < 0) return p;
    }
    return prizes.filter((p) => p.chance > 0).pop();
  }

  // Nachricht -> Spin { id, name, text } oder null (Sub oder "!loot Name").
  // Mit !lootaus lösen Subs nichts aus, "!loot Name" geht weiterhin.
  function spinFromMessage(msg, cfg, enabled = true) {
    const sub = subFromNotice(msg, cfg.geschenkGewinner);
    if (sub) return enabled ? sub : null;
    const command = commandFromChat(msg);
    return command && command.type === "spin"
      ? { id: command.id, name: command.name, text: "öffnet eine Lootbox" } : null;
  }

  // Farbe und Name für die Anzeige; undefined, wenn unbekannt
  function rarityOf(prize, cfg) {
    if (prize.topf) return { name: "Los-Topf", farbe: "#9be15d" };
    return Object.hasOwn(cfg.seltenheiten, prize.seltenheit) ? cfg.seltenheiten[prize.seltenheit] : undefined;
  }

  // Los-Topf. Bekommt jede Chat-Nachricht und merkt sich die Lose.
  // state: null oder { id, number, prize, open, entries: [[userId, Name], …] }
  function createRaffle(cfg, saved) {
    const options = cfg.losTopf || {};
    const onlyFollowers = options.nurFollower !== false;
    let state = saved && Array.isArray(saved.entries) ? saved : null;
    let names = new Map(state ? state.entries : []);
    let followersMode = false;

    // Liefert null, { changed: true } oder { changed: true, draw: {…} }
    function handle(msg) {
      const t = msg.tags;
      if (msg.command === "ROOMSTATE") {
        if (!("followers-only" in t)) return null;
        followersMode = Number(t["followers-only"]) >= 0;
        return { changed: true };
      }
      const command = commandFromChat(msg);
      if (command) {
        if (command.type === "raffleStart" && !(state && state.open)) {
          names = new Map();
          state = { id: command.id, open: true, entries: [],
            number: command.number || String(options.zahl ?? 42),
            prize: command.prize || String(options.preis || "").trim() };
          return { changed: true };
        }
        if (command.type === "raffleStop" && state) {
          state = null;
          return { changed: true };
        }
        if (command.type === "raffleDraw") return draw(command.id);
        return null;
      }
      if (msg.command !== "PRIVMSG" || !state || !state.open) return null;
      if (onlyFollowers && !followersMode) return null;
      if (fromOtherChannel(t) || !t["user-id"] || names.has(t["user-id"])) return null;
      if (/(^|,)broadcaster\//.test(t.badges || "")) return null;
      if (chatText(msg) !== state.number) return null;
      const name = t["display-name"] || msg.prefix.split("!")[0];
      names.set(t["user-id"], name);
      state.entries.push([t["user-id"], name]);
      return { changed: true };
    }

    // Jedes Los bekommt aus der Zieh-Nachricht eine Zufallszahl, die kleinste
    // gewinnt. So kommen Overlay und Verlauf auf denselben Gewinner.
    function draw(id) {
      if (!state || !names.size) return null;
      let winner = null, best = Infinity;
      for (const user of names.keys()) {
        const value = hashToUnit(id + ":" + user);
        if (value < best) { best = value; winner = user; }
      }
      const result = { id, name: names.get(winner), names: [...names.values()], prize: state.prize };
      // Gewinner raus, damit ein weiteres !topfziehen jemand anderen trifft
      names.delete(winner);
      state.entries = [...names];
      state.open = false;
      return { changed: true, draw: result };
    }

    return { handle, get state() { return state; }, get blocked() { return onlyFollowers && !followersMode; } };
  }

  // Ziehung -> Gewinn-Einträge. Ohne Preis gibt es einen Lootbox-Spin.
  const raffleWin = (d) => d.prize
    ? { id: d.id, name: d.name, prize: { topf: true, name: d.prize, icon: "🎟️" } } : null;
  const raffleSpin = (d) => d.prize
    ? null : { id: d.id + "-lootbox", name: d.name, text: "hat den Los-Topf gewonnen" };

  function configError(cfg) {
    if (!cfg) return "config.js konnte nicht geladen werden (fehlt ein Komma oder Anführungszeichen?)";
    if (!/^\w+$/.test(cfg.kanal || "")) return "In config.js fehlt ein gültiger Kanalname";
    if (!Array.isArray(cfg.preise) || !cfg.preise.length) return "In config.js stehen keine Preise";
    for (const p of cfg.preise) {
      if (!p || !p.name) return "Ein Preis in config.js hat keinen Namen";
      if (!Number.isFinite(p.chance) || p.chance < 0) return `Preis "${p.name}": chance muss eine Zahl ab 0 sein`;
      if (!Object.hasOwn(cfg.seltenheiten || {}, p.seltenheit)) return `Preis "${p.name}": unbekannte seltenheit "${p.seltenheit}"`;
    }
    if (!cfg.preise.some((p) => p.chance > 0)) return "Mindestens ein Preis braucht eine chance über 0";
    return null;
  }

  // Chat-Nachricht -> { id, user, name, parts: [{ text, emote? }] } für den Chat im Bild.
  // Befehle (!…) und Nachrichten aus geteilten Chats anderer Kanäle fallen weg.
  function chatLine(msg) {
    if (msg.command !== "PRIVMSG") return null;
    const t = msg.tags;
    const text = (msg.params[1] || "").replace(/^\u0001ACTION (.*)\u0001$/, "$1");
    if (!text.trim() || text.startsWith("!")) return null;
    if (t["source-room-id"] && t["source-room-id"] !== t["room-id"]) return null;
    const chars = [...text]; // Twitch zählt ganze Zeichen, auch bei Emojis
    const spots = (t.emotes || "").split("/").filter(Boolean).flatMap((entry) => {
      const [emote, places = ""] = entry.split(":");
      return places.split(",").map((place) => {
        const [from, to] = place.split("-").map(Number);
        return { emote, from, to };
      });
    }).filter((s) => s.from <= s.to && s.to < chars.length).sort((a, b) => a.from - b.from);
    const parts = [];
    let at = 0;
    for (const { emote, from, to } of spots) {
      if (from < at) continue;
      if (from > at) parts.push({ text: chars.slice(at, from).join("") });
      parts.push({ text: chars.slice(from, to + 1).join(""), emote });
      at = to + 1;
    }
    if (at < chars.length) parts.push({ text: chars.slice(at).join("") });
    return { id: t.id || "", user: t["user-id"] || "", name: t["display-name"] || msg.prefix.split("!")[0], parts };
  }

  const api = { parseIrc, chatLine, subFromNotice, commandFromChat, spinFromMessage, rarityOf, createRaffle, raffleWin, raffleSpin, hashToUnit, pickPrize, configError };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.LootCore = api;
})(typeof window === "undefined" ? globalThis : window);
