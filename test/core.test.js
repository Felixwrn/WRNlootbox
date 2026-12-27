const test = require("node:test");
const assert = require("node:assert");
const C = require("../core.js");

const notice = (tags) => C.parseIrc(`@${tags} :tmi.twitch.tv USERNOTICE #felixwrn :hi : there`);
const chat = (tags, text) => C.parseIrc(`@${tags} :a!a@a.tmi.twitch.tv PRIVMSG #felixwrn :${text}`);

test("parst Tags und Text", () => {
  const m = notice("a=x\\sy\\:z;b=");
  assert.equal(m.tags.a, "x y;z");
  assert.equal(m.tags.b, "");
  assert.deepEqual(m.params, ["#felixwrn", "hi : there"]);
  assert.deepEqual(C.parseIrc("PING :tmi.twitch.tv").params, ["tmi.twitch.tv"]);
});

test("erkennt Subs, Resubs und Geschenke", () => {
  assert.deepEqual(C.subFromNotice(notice("msg-id=sub;id=1;display-name=Anna")), { id: "1", name: "Anna", text: "hat abonniert" });
  assert.match(C.subFromNotice(notice("msg-id=resub;id=2;display-name=Ben;msg-param-cumulative-months=7")).text, /7 Monaten/);
  const gift = notice("msg-id=subgift;id=3;display-name=Cem;login=cem;msg-param-recipient-display-name=Dana");
  assert.equal(C.subFromNotice(gift, "schenker").name, "Cem");
  assert.equal(C.subFromNotice(gift, "beschenkter").name, "Dana");
});

test("zählt Gift-Bomben-Ankündigung, Raids und Shared Chat nicht als Sub", () => {
  for (const id of ["submysterygift", "raid", "sharedchatnotice"]) {
    assert.equal(C.subFromNotice(notice(`msg-id=${id};source-msg-id=sub;id=1`)), null);
  }
});

test("Befehle nur für Streamer und Mods", () => {
  assert.equal(C.commandFromChat(chat("badges=subscriber/1;mod=0", "!loottest")), null);
  assert.equal(C.commandFromChat(chat("badges=broadcaster/1;mod=0", "!loottest")).type, "test");
  assert.equal(C.commandFromChat(chat("badges=;mod=1", "!loot @Anna")).name, "Anna");
  assert.equal(C.commandFromChat(chat("mod=1", "!loot")), null);
  assert.equal(C.commandFromChat(chat("mod=1;room-id=1;source-room-id=2", "!loottest")), null);
});

test("Subs und !loot werden zu Spins, andere Nachrichten nicht", () => {
  assert.equal(C.spinFromMessage(notice("msg-id=sub;id=1;display-name=Anna"), {}).name, "Anna");
  assert.equal(C.spinFromMessage(chat("mod=1;id=2", "!loot Ben"), {}).name, "Ben");
  assert.equal(C.spinFromMessage(chat("mod=1;id=3", "!loottest"), {}), null);
  assert.equal(C.spinFromMessage(chat("mod=0;id=4", "hallo"), {}), null);
});

test("Verteilung entspricht den Chancen", () => {
  const prizes = [{ name: "a", chance: 90 }, { name: "nie", chance: 0 }, { name: "b", chance: 10 }];
  const n = 50000, count = { a: 0, b: 0, nie: 0 };
  for (let i = 0; i < n; i++) count[C.pickPrize(prizes, C.hashToUnit("id-" + i)).name]++;
  assert.equal(count.nie, 0);
  assert.ok(Math.abs(count.b / n - 0.1) < 0.01, `b: ${count.b / n}`);
});

test("alle Preise treffen ihre Chance bei Twitch-artigen IDs", () => {
  const { randomUUID } = require("node:crypto");
  const prizes = [20, 18, 18, 13, 12, 8, 5, 4, 2].map((chance) => ({ chance, hits: 0 }));
  const n = 200000;
  for (let i = 0; i < n; i++) C.pickPrize(prizes, C.hashToUnit(randomUUID())).hits++;
  for (const p of prizes) assert.ok(Math.abs(p.hits / n - p.chance / 100) < 0.006, `${p.chance}%: ${p.hits / n}`);
});

test("mitgelieferte Config ist gültig, Fehler werden gemeldet", () => {
  global.window = {};
  require("../config.js");
  const cfg = global.window.LOOTBOX_CONFIG;
  delete global.window;
  assert.equal(C.configError(cfg), null);
  assert.ok(C.configError(undefined));
  assert.match(C.configError({ ...cfg, preise: [{ name: "x", chance: 1, seltenheit: "?" }] }), /seltenheit/);
});

const say = (user, text, extra = "") => chat(`user-id=${user};display-name=${user};id=m${extra}`, text);
const mode = (value) => C.parseIrc(`@followers-only=${value} :tmi.twitch.tv ROOMSTATE #felixwrn`);

test("Los-Topf: nur richtige Zahl, einmal pro Person, nur im Follower-Modus", () => {
  const r = C.createRaffle({ losTopf: { nurFollower: true, zahl: 7 } });
  r.handle(say("a", "42"));
  r.handle(chat("mod=1;id=s", "!topf 42 VIP für eine Woche"));
  assert.deepEqual([r.state.number, r.state.prize], ["42", "VIP für eine Woche"]);
  r.handle(say("a", "42"));
  assert.equal(r.state.entries.length, 0, "Follower-Modus aus");
  r.handle(mode(0));
  for (const m of [say("a", "42"), say("a", "42"), say("b", " 42 "), say("c", "43"), say("d", "42 bitte"),
    say("e", "42", ";badges=broadcaster/1"), say("f", "42", ";room-id=1;source-room-id=2")]) r.handle(m);
  assert.deepEqual(r.state.entries.map((e) => e[0]), ["a", "b"]);
  r.handle(chat("mod=0;id=x", "!topfziehen"));
  r.handle(chat("mod=1;id=y", "!topf 99"));
  assert.equal(r.state.number, "42", "laufender Topf wird nicht überschrieben");
  r.handle(mode(-1));
  r.handle(say("g", "42"));
  assert.equal(r.state.entries.length, 2);
  const first = r.handle(chat("mod=1;id=z1", "!topfziehen")).draw;
  const second = r.handle(chat("mod=1;id=z2", "!topfziehen")).draw;
  assert.deepEqual([first.name, second.name].sort(), ["a", "b"]);
  assert.equal(r.handle(chat("mod=1;id=z3", "!topfziehen")), null, "Topf leer");
  r.handle(chat("mod=1;id=s2", "!topf"));
  assert.deepEqual([r.state.number, r.state.prize, r.state.entries.length], ["7", "", 0]);
  r.handle(chat("mod=1", "!topfstop"));
  assert.equal(r.state, null);
});

test("Los-Topf: Ziehung ist fair und unabhängig von der Reihenfolge", () => {
  const { randomUUID } = require("node:crypto");
  const users = ["101", "102", "103", "104", "105"];
  const draw = (order, id) => {
    const r = C.createRaffle({ losTopf: { nurFollower: false } });
    r.handle(chat("mod=1;id=s", "!topf 1"));
    order.forEach((u) => r.handle(say(u, "1")));
    return r.handle(chat(`mod=1;id=${id}`, "!topfziehen")).draw.name;
  };
  const n = 20000, hits = {};
  for (let i = 0; i < n; i++) {
    const id = randomUUID();
    const name = draw(users, id);
    if (i < 200) assert.equal(draw([...users].reverse(), id), name);
    hits[name] = (hits[name] || 0) + 1;
  }
  for (const u of users) assert.ok(Math.abs(hits[u] / n - 0.2) < 0.02, `${u}: ${hits[u] / n}`);
});

test("!lootaus schaltet nur Subs ab und ist Mods vorbehalten", () => {
  assert.deepEqual(C.commandFromChat(chat("mod=1", "!lootaus")), { type: "enable", on: false });
  assert.deepEqual(C.commandFromChat(chat("mod=1", "!LootAn")), { type: "enable", on: true });
  assert.equal(C.commandFromChat(chat("mod=0", "!lootaus")), null);
  assert.equal(C.spinFromMessage(notice("msg-id=sub;id=1;display-name=Anna"), {}, false), null);
  assert.equal(C.spinFromMessage(notice("msg-id=subgift;id=1;display-name=Anna"), {}, false), null);
  assert.equal(C.spinFromMessage(chat("mod=1;id=2", "!loot Ben"), {}, false).name, "Ben");
});

test("Chat im Bild: Emotes, Befehle, geteilter Chat", () => {
  const line = C.chatLine(chat("id=1;user-id=7;display-name=Anna;emotes=25:3-7,9-13", "😀  Kappa Kappa ok"));
  assert.deepEqual(line, { id: "1", user: "7", name: "Anna", parts: [
    { text: "😀  " }, { text: "Kappa", emote: "25" }, { text: " " }, { text: "Kappa", emote: "25" }, { text: " ok" }] });
  assert.equal(C.chatLine(chat("id=1", "!loot Ben")), null);
  assert.equal(C.chatLine(chat("id=1;room-id=1;source-room-id=2", "hi")), null);
  assert.deepEqual(C.chatLine(chat("id=1;display-name=A;emotes=25:0-99", "\u0001ACTION winkt\u0001")).parts, [{ text: "winkt" }]);
});
