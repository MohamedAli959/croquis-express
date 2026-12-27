"use strict";
/* node --test test/visa.test.js : logique d'alerte avec une fausse source et de faux envois. */
const test = require("node:test"), assert = require("node:assert");
const webpush = require("web-push");
let now = Date.parse("2026-12-27T09:00:00Z"), feed, sent = [], pushError = null;
Date.now = () => now;
global.fetch = async () => { if (!feed) throw new Error("coupure"); return { ok: true, json: async () => feed }; };
webpush.sendNotification = async (s, p) => { if (pushError) throw pushError; sent.push(JSON.parse(p)); };
const handler = require("../api/visa.js");

const P = "france_tunis_tourism_primo", V = "france_tunis_tourism_vise";
const setFeed = (p, v = "no_slot") => { const t = new Date(now).toISOString(); feed = { last_checked_at: t, categories: [[P, "PRIMO", p], [V, "VISE", v]].map(([id, label, status]) => ({ id, country: "france", center: "Tunis", label, status, checked_at: t, observed_at: status === "available" ? t : null, page_url: "https://rendez-vous-visa.com/x" })) }; };
async function call(url, body) {
  const res = { setHeader() {}, end(s) { this.body = JSON.parse(s); } };
  await handler({ method: body ? "POST" : "GET", url, body, headers: {} }, res); return res;
}
const tick = async (min = 1) => { now += min * 60e3; sent = []; };
const run = () => call("/api/visa?tick=1");
const sub = { endpoint: "https://web.push.apple.com/abc", keys: { p256dh: "x", auth: "y" } };

test("parcours complet", async () => {
  setFeed("no_slot"); await run();
  assert.equal((await call("/api/visa", { action: "subscribe", sub: { ...sub, endpoint: "https://evil.example/fcm.googleapis.com" }, cats: [P] })).statusCode, 400);
  assert.equal((await call("/api/visa", { action: "subscribe", sub, cats: ["inconnu"] })).statusCode, 400);
  assert.equal((await call("/api/visa", { action: "subscribe", sub, cats: [P] })).statusCode, 200);

  await tick(); setFeed("no_slot", "available"); await run(); assert.equal(sent.length, 0, "autre catégorie : silence");
  await tick(); setFeed("available"); await run(); assert.equal(sent.length, 1);
  assert.match(sent[0].body, /Tunis · PRIMO \(vu à 10:02\)/); assert.equal(sent[0].url, "https://visas-fr.tlscontact.com/");
  await run(); assert.equal(sent.length, 1, "verrou : pas de doublon");
  await tick(); setFeed("available"); await run(); assert.equal(sent.length, 0, "toujours ouvert : pas de rafale");
  await tick(); setFeed("error"); await run(); await tick(); setFeed("available"); await run(); assert.equal(sent.length, 0, "erreur passagère : pas une nouvelle ouverture");
  await tick(15); setFeed("available"); await run(); assert.equal(sent.length, 1, "rappel après 15 min");
  await tick(); setFeed("no_slot"); await run(); await tick(); setFeed("available"); await run(); assert.equal(sent.length, 1, "réouverture");

  await tick(); setFeed("available", "available"); await run(); sent = [];
  await call("/api/visa", { action: "subscribe", sub, cats: [P, V] }); assert.equal(sent.length, 1, "déjà ouvert à l'abonnement"); assert.match(sent[0].body, /VISE/);

  feed = null; await tick(10); assert.equal((await run()).statusCode, 502); assert.equal(sent.length, 0);
  await tick(25); await run(); assert.match(sent[0].title, /interrompue/);
  await tick(); await run(); assert.equal(sent.length, 0, "panne signalée une fois");
  setFeed("no_slot"); await tick(); await run();
  let s = (await call("/api/visa")).body; assert.equal(s.down, false); assert.equal(s.auto, true); assert(s.vapid);
  now += 25 * 60e3; s = (await call("/api/visa")).body; assert.equal(s.auto, false, "planificateur arrêté : signalé");

  pushError = Object.assign(new Error("parti"), { statusCode: 410 }); await tick(); setFeed("available"); await run(); pushError = null;
  assert.equal((await call("/api/visa", { action: "test", sub })).statusCode, 404, "appareil disparu : retiré");
});
