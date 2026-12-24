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
  assert.equal(cfg.preise.reduce((s, p) => s + p.chance, 0), 100);
  assert.ok(C.configError(undefined));
  assert.match(C.configError({ ...cfg, preise: [{ name: "x", chance: 1, seltenheit: "?" }] }), /seltenheit/);
});
