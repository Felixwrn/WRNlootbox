(function () {
  "use strict";
  const Core = window.LootCore;
  const cfg = window.LOOTBOX_CONFIG;
  const $ = (id) => document.getElementById(id);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const testMode = new URLSearchParams(location.search).has("test");

  const problem = Core.configError(cfg);
  if (problem) {
    $("error").textContent = "WRN Lootbox: " + problem;
    $("error").hidden = false;
    return;
  }

  const channel = cfg.kanal.toLowerCase();
  const seconds = (key, fallback) => (cfg[key] > 0 ? cfg[key] : fallback) * 1000;

  // ---------- Darstellung ----------
  const stage = $("stage");
  if (cfg.position === "oben" || cfg.position === "unten") stage.classList.add(cfg.position);
  function fit() {
    stage.style.transform = `scale(${Math.min(innerWidth / 1920, innerHeight / 1080)})`;
  }
  addEventListener("resize", fit);
  fit();

  const CARD = 232; // Kartenbreite + Abstand
  const WINNER_AT = 50;
  const rarityOf = (prize) => cfg.seltenheiten[prize.seltenheit];

  function card(prize) {
    const el = document.createElement("div");
    el.className = "card";
    el.style.setProperty("--c", rarityOf(prize).farbe);
    const icon = prize.icon || "🎁";
    if (/\.(png|jpe?g|gif|webp|svg)$/i.test(icon)) {
      const img = document.createElement("img");
      img.src = icon;
      el.append(img);
    } else {
      const div = document.createElement("div");
      div.className = "icon";
      div.textContent = icon;
      el.append(div);
    }
    const label = document.createElement("span");
    label.textContent = prize.name;
    el.append(label);
    return el;
  }

  // ---------- Ton (wird erzeugt, keine Dateien nötig) ----------
  let audio;
  function tone(freq, length, { type = "triangle", delay = 0, gain = 1, to = freq } = {}) {
    const volume = Math.min(1, Math.max(0, Number(cfg.lautstaerke) || 0)) * gain;
    if (!volume) return;
    audio ||= new AudioContext();
    if (audio.state === "suspended") {
      audio.resume().catch(() => {});
      return; // sonst würden sich Töne anstauen
    }
    const at = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length);
    amp.gain.setValueAtTime(volume, at);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(amp).connect(audio.destination);
    osc.start(at);
    osc.stop(at + length);
  }
  const sounds = {
    open: () => tone(90, 0.5, { type: "sawtooth", to: 420, gain: 0.4 }),
    tick: () => tone(1100, 0.04, { type: "square", gain: 0.15 }),
    win: (big) => (big ? [523, 659, 784, 1047, 1319] : [523, 659, 784])
      .forEach((f, i) => tone(f, 0.5, { delay: i * 0.1, gain: 0.5 })),
  };

  // ---------- Funken ----------
  function burst(color, count) {
    const canvas = $("sparks");
    const ctx = canvas.getContext("2d");
    const mid = { oben: 270, unten: 810 }[cfg.position] || 540;
    const parts = Array.from({ length: count }, () => {
      const angle = Math.random() * Math.PI * 2;
      const speed = 300 + Math.random() * 900;
      return { x: 960, y: mid, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 300,
        size: 8 + Math.random() * 14, spin: Math.random() * 10, color: Math.random() < 0.3 ? "#f6f4ec" : color };
    });
    const start = performance.now();
    let last = start;
    (function frame(now) {
      const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
      const age = Math.max(0, now - start) / 2200;
      last = now;
      ctx.clearRect(0, 0, 1920, 1080);
      if (age >= 1) return;
      ctx.globalAlpha = 1 - age;
      for (const p of parts) {
        p.vy += 1100 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.spin * age * 4);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      requestAnimationFrame(frame);
    })(start);
  }

  // ---------- Animation ----------
  let skipCurrent = null;
  const running = new Set();

  async function play(el, frames, options) {
    const anim = el.animate(frames, { fill: "forwards", easing: "ease-out", ...options });
    running.add(anim);
    // Der Timer sichert ab, falls der Browser in OBS das Ende nicht meldet
    // (z. B. nach einem Szenenwechsel). Sonst bliebe das Overlay stehen.
    await Promise.race([
      anim.finished.catch(() => { /* abgebrochen durch Skip */ }),
      sleep(options.duration + 400),
    ]);
    running.delete(anim);
  }
  function showStage() {
    stage.classList.remove("idle");
  }
  // OBS behält manchmal das letzte Bild, wenn sich danach nichts mehr ändert.
  // Deshalb nach dem Ausblenden noch ein paar unsichtbare Neuzeichnungen auslösen.
  async function forceRepaint() {
    for (let i = 0; i < 6; i++) {
      $("refresh").style.background = i % 2 ? "transparent" : "rgba(0,0,0,.004)";
      await sleep(80);
    }
  }
  function resetStage() {
    stage.classList.add("idle");
    forceRepaint();
    for (const el of [$("crate"), $("panel"), $("reel"), $("result"), $("history"), ...$("crate").children]) {
      el.getAnimations().forEach((a) => a.cancel());
    }
    $("panel").classList.remove("won");
  }

  async function spin(entry, fast, isSkipped) {
    const prize = entry.prize;
    const rarity = rarityOf(prize);
    $("who").textContent = entry.name;
    $("what").textContent = entry.text;
    $("rarity").textContent = rarity.name;
    $("prize").textContent = prize.name;
    $("panel").style.setProperty("--rarity", rarity.farbe);

    const cards = [];
    for (let i = 0; i < WINNER_AT + 6; i++) {
      cards.push(card(i === WINNER_AT ? prize : Core.pickPrize(cfg.preise, Math.random())));
    }
    cards[WINNER_AT].classList.add("winner");
    $("reel").replaceChildren(...cards);

    const crate = $("crate");
    if (!fast) {
      await play(crate, [
        { opacity: 0, transform: "translateY(-500px)" },
        { opacity: 1, transform: "translateY(0)", offset: 0.6, easing: "ease-out" },
        { opacity: 1, transform: "translateY(-40px)", offset: 0.8, easing: "ease-in" },
        { opacity: 1, transform: "translateY(0)" },
      ], { duration: 700, easing: "ease-in" });
      if (isSkipped()) return;
      await play(crate, [0, -5, 5, -7, 7, -4, 0].map((d) => ({ opacity: 1, transform: `rotate(${d}deg)` })), { duration: 600 });
      if (isSkipped()) return;
      sounds.open();
      play(crate.querySelector(".glow"), [{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
      await play(crate.querySelector(".lid"), [
        { transform: "none", opacity: 1 },
        { transform: "translate(90px,-260px) rotate(50deg)", opacity: 0 },
      ], { duration: 380 });
      if (isSkipped()) return;
      play(crate, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(1.5)" }], { duration: 250 });
    }
    play($("panel"), [{ opacity: 0, transform: "scaleX(.2)" }, { opacity: 1, transform: "none" }], { duration: 320 });

    // Zielposition: irgendwo innerhalb der Gewinnerkarte, nie auf der Kante
    const inside = 30 + Math.random() * 160;
    const from = -2 * CARD;
    const target = 700 - (WINNER_AT * CARD + inside);
    let spinning = true;
    let lastIndex = -1;
    (function watch() {
      if (!spinning) return;
      const x = new DOMMatrix(getComputedStyle($("reel")).transform).m41;
      const index = Math.floor((700 - x) / CARD);
      if (index !== lastIndex && lastIndex >= 0) sounds.tick();
      lastIndex = index;
      requestAnimationFrame(watch);
    })();
    await play($("reel"), [{ transform: `translateX(${from}px)` }, { transform: `translateX(${target}px)` }], {
      duration: fast ? seconds("spinDauerSchnell", 3) : seconds("spinDauer", 7),
      easing: "cubic-bezier(.1,.7,.12,1)",
    });
    spinning = false;
    if (isSkipped()) return;

    // Gewinnerkarte sauber in die Mitte rücken
    $("panel").classList.add("won");
    play($("reel"), [{ transform: `translateX(${target}px)` }, { transform: `translateX(${700 - WINNER_AT * CARD - 110}px)` }], { duration: 300 });
    play($("result"), [{ opacity: 0, transform: "translateY(100%)" }, { opacity: 1, transform: "none" }], { duration: 300 });
    const share = prize.chance / cfg.preise.reduce((s, p) => s + p.chance, 0);
    sounds.win(share <= 0.06);
    burst(rarity.farbe, share <= 0.06 ? 220 : 70);
    await Promise.race([sleep(fast ? seconds("gewinnAnzeigeSchnell", 2.5) : seconds("gewinnAnzeige", 6)), entry.skipSignal]);
    if (isSkipped()) return;
    await play($("panel"), [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(40px)" }], { duration: 300, easing: "ease-in" });
  }

  // ---------- Warteschlange, übersteht ein Neuladen ----------
  const store = {
    load(key) {
      try {
        const list = JSON.parse(localStorage.getItem(`wrnlootbox.${channel}.${key}`));
        return Array.isArray(list) ? list : [];
      } catch { return []; }
    },
    save(key, value) {
      try { localStorage.setItem(`wrnlootbox.${channel}.${key}`, JSON.stringify(value)); } catch { /* ohne Speicher weiter */ }
    },
  };
  const valid = (e) => e && e.prize && Object.hasOwn(cfg.seltenheiten, e.prize.seltenheit);
  const queue = store.load("queue").filter(valid);
  let wins = store.load("wins").filter(valid);
  const seen = new Set([...queue, ...wins].map((e) => e.id));
  let historyWanted = false;
  let busy = false;

  const saveQueue = () => store.save("queue", queue.filter((e) => !e.test));
  const showWaiting = () => {
    $("waiting").textContent = queue.length > 1 ? `noch ${queue.length - 1} in der Warteschlange` : "";
  };

  function enqueue({ id, name, text, test = false }) {
    id ||= `${Date.now()}-${Math.random()}`;
    if (seen.has(id)) return;
    seen.add(id);
    queue.push({ id, name, text, test, prize: Core.pickPrize(cfg.preise, Core.hashToUnit(id)) });
    saveQueue();
    showWaiting();
    work();
  }

  // Ist die Szene in OBS gerade nicht sichtbar, warten die Spins.
  const visible = () => document.hidden
    ? new Promise((r) => document.addEventListener("visibilitychange", function on() {
        if (document.hidden) return;
        document.removeEventListener("visibilitychange", on);
        r();
      }))
    : Promise.resolve();

  async function work() {
    if (busy) return;
    busy = true;
    while (queue.length || historyWanted) {
      await visible();
      if (historyWanted) {
        historyWanted = false;
        await showHistory();
        continue;
      }
      const entry = queue[0];
      let skipped = false;
      entry.skipSignal = new Promise((resolve) => {
        skipCurrent = () => {
          skipped = true;
          resolve();
          running.forEach((a) => a.cancel());
        };
      });
      showWaiting();
      showStage();
      try {
        await spin(entry, queue.length > 3, () => skipped);
      } catch (error) {
        console.error("Spin fehlgeschlagen", error);
      }
      skipCurrent = null;
      resetStage();
      queue.shift();
      if (!entry.test) {
        const { id, name, prize } = entry;
        wins = [{ id, name, prize, at: Date.now() }, ...wins].slice(0, 200);
        store.save("wins", wins);
      }
      saveQueue();
      await sleep(300);
    }
    busy = false;
  }

  async function showHistory() {
    const rows = wins.slice(0, 10).map((win) => {
      const li = document.createElement("li");
      li.style.setProperty("--c", rarityOf(win.prize).farbe);
      for (const text of [win.name, win.prize.name]) {
        const span = document.createElement("span");
        span.textContent = text;
        li.append(span);
      }
      return li;
    });
    if (!rows.length) {
      const li = document.createElement("li");
      li.textContent = "Noch keine Gewinne";
      rows.push(li);
    }
    $("history").querySelector("ol").replaceChildren(...rows);
    showStage();
    await play($("history"), [{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
    await sleep(12000);
    await play($("history"), [{ opacity: 1 }, { opacity: 0 }], { duration: 250 });
    resetStage();
  }

  // ---------- Twitch-Chat (anonym, nur lesen) ----------
  const setStatus = (text) => { $("status").textContent = text; };

  function handle(line, socket) {
    const msg = Core.parseIrc(line);
    if (msg.command === "PING") return socket.send("PONG :" + (msg.params[0] || ""));
    if (msg.command === "RECONNECT") return socket.drop();
    if (msg.command === "ROOMSTATE") return setStatus(`Verbunden mit #${channel}`);
    const sub = Core.subFromNotice(msg, cfg.geschenkGewinner);
    if (sub) return enqueue(sub);
    const command = Core.commandFromChat(msg);
    if (!command) return;
    if (command.type === "spin") enqueue({ id: command.id, name: command.name, text: "öffnet eine Lootbox" });
    if (command.type === "test") testSpin(command.id);
    if (command.type === "skip" && skipCurrent) skipCurrent();
    if (command.type === "history") { historyWanted = true; work(); }
  }

  let retry = 0;
  function connect() {
    setStatus(`Verbinde mit #${channel} …`);
    const socket = new WebSocket("wss://irc-ws.chat.twitch.tv:443");
    let lastData = Date.now();
    let done = false;
    // Eigener Ping, damit eine still abgerissene Verbindung auffällt
    const heartbeat = setInterval(() => {
      if (Date.now() - lastData > 75000) return socket.drop();
      if (socket.readyState === WebSocket.OPEN) socket.send("PING :wrnlootbox");
    }, 30000);
    socket.drop = () => {
      if (done) return;
      done = true;
      clearInterval(heartbeat);
      socket.close();
      setStatus("Verbindung getrennt, neuer Versuch …");
      setTimeout(connect, Math.min(30000, 1000 * 2 ** retry++));
    };
    socket.onopen = () => {
      socket.send("CAP REQ :twitch.tv/tags twitch.tv/commands");
      socket.send("NICK justinfan" + (10000 + Math.floor(Math.random() * 80000)));
      socket.send("JOIN #" + channel);
    };
    socket.onmessage = (event) => {
      if (done) return;
      lastData = Date.now();
      retry = 0;
      for (const line of String(event.data).split("\r\n")) if (line) handle(line, socket);
    };
    socket.onclose = socket.drop;
  }

  function testSpin(id) {
    enqueue({ id, name: "TestUser", text: "hat abonniert", test: true });
  }
  if (testMode) {
    document.body.classList.add("test");
    $("testbar").hidden = false;
    $("testbutton").onclick = () => testSpin();
  }

  connect();
  work();
})();
