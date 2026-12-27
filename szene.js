// Fertige Szenen: szene.html?szene=start | pause | unterbrochen | ende | chatting | gaming | podcast
(function () {
  "use strict";
  const Core = window.LootCore;
  const cfg = window.LOOTBOX_CONFIG || {};
  const $ = (id) => document.getElementById(id);
  const query = new URLSearchParams(location.search);
  const channel = String(cfg.kanal || "felixwrn").toLowerCase();

  const SCENES = {
    start: { titel: "Gleich geht’s los", text: "Hol dir was zu trinken und mach’s dir bequem", minuten: 5, chat: true },
    pause: { titel: "Kurze Pause", text: "Bin gleich wieder da", chat: true },
    unterbrochen: { titel: "Verbindung unterbrochen", text: "Bleib dran, ich bin gleich wieder da", chat: true },
    ende: { titel: "Danke fürs Zuschauen!", text: `Bis zum nächsten Mal auf twitch.tv/${channel}` },
    chatting: { titel: "Just Chatting", text: `twitch.tv/${channel}`, chat: true, kamera: true },
    gaming: { kamera: true },
    podcast: { titel: "WRN Podcast", text: `twitch.tv/${channel}`, kamera: true },
  };
  const wanted = String(query.get("szene")).toLowerCase();
  const id = Object.hasOwn(SCENES, wanted) ? wanted : "start";
  const scene = SCENES[id];
  document.body.className = id;
  $("title").textContent = query.get("titel") ?? scene.titel ?? "";
  $("text").textContent = query.get("text") ?? scene.text ?? "";

  function fit() {
    $("stage").style.transform = `scale(${Math.min(innerWidth / 1920, innerHeight / 1080)})`;
  }
  addEventListener("resize", fit);
  fit();

  // ---------- Kamera ----------
  if (scene.kamera) {
    const name = query.get("name");
    $("cam").src = "facecam.html" + (name === null ? "" : "?name=" + encodeURIComponent(name));
    $("cam").hidden = false;
    if (id === "podcast") {
      $("cam2").src = "facecam.html?name=" + encodeURIComponent(query.get("gast") ?? "Gast");
      $("cam2").hidden = false;
    }
    if (id === "gaming") {
      const match = /^(oben|unten)-(links|rechts)$/.exec(query.get("ecke"));
      const [y, x] = match ? match.slice(1) : ["oben", "links"];
      $("cam").style[y === "oben" ? "top" : "bottom"] = "40px";
      $("cam").style[x === "links" ? "left" : "right"] = "40px";
    }
  }

  // ---------- Countdown ----------
  // ?minuten=10 zählt ab dem Einblenden, ?um=20:15 bis zur Uhrzeit, ?minuten=0 schaltet ihn aus
  const minutes = Number(query.get("minuten") ?? scene.minuten ?? 0);
  const time = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(query.get("um") || "");
  if ((id === "start" || id === "pause") && (time || minutes > 0)) {
    let end;
    const restart = () => {
      if (time) {
        const target = new Date();
        target.setHours(+time[1], +time[2], 0, 0);
        // Erst weit nach der Uhrzeit ist der nächste Tag gemeint
        if (Date.now() - target > 6 * 3600e3) target.setDate(target.getDate() + 1);
        end = +target;
      } else {
        end = Date.now() + minutes * 60e3;
      }
      tick();
    };
    const tick = () => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      const pad = (n) => String(n).padStart(2, "0");
      const h = Math.floor(left / 3600);
      const m = Math.floor(left / 60) % 60;
      $("clock").classList.toggle("long", h > 0);
      $("clock").textContent = !left ? "Jetzt!" : (h ? `${h}:${pad(m)}` : m) + ":" + pad(left % 60);
    };
    $("clock").hidden = false;
    restart();
    setInterval(tick, 250);
    // OBS lädt die Seite schon beim Programmstart. Neu zählen, sobald die Szene live ist.
    addEventListener("obsSourceActiveChanged", (event) => { if (event.detail && event.detail.active) restart(); });
  }

  // ---------- Chat ----------
  if (scene.chat && query.get("chat") !== "aus") {
    $("chat").hidden = false;
    const log = $("log");
    const remove = (test) => [...log.children].forEach((row) => { if (row.id !== "empty" && test(row.dataset)) row.remove(); });
    const onMessage = (msg) => {
      // Gelöschte Nachrichten und Banns auch hier sofort entfernen
      if (msg.command === "CLEARMSG") return remove((d) => d.id === msg.tags["target-msg-id"]);
      if (msg.command === "CLEARCHAT") return remove((d) => !msg.params[1] || d.user === msg.tags["target-user-id"]);
      const line = Core.chatLine(msg);
      if (!line) return;
      $("empty").hidden = true;
      const row = document.createElement("p");
      row.dataset.id = line.id;
      row.dataset.user = line.user;
      const name = document.createElement("b");
      name.textContent = line.name + " ";
      row.append(name);
      for (const part of line.parts) {
        if (!part.emote) { row.append(part.text); continue; }
        const img = document.createElement("img");
        img.src = `https://static-cdn.jtvnw.net/emoticons/v2/${encodeURIComponent(part.emote)}/default/dark/2.0`;
        img.alt = part.text;
        row.append(img);
      }
      log.append(row);
      while (log.children.length > 40) log.children[1].remove(); // Kind 0 ist der Platzhalter
    };
    window.LootChat.connect(channel, { onMessage, onStatus: () => {} });
  }
})();
