"use strict";
/* Visa Alerte : surveille les rendez-vous de visa et envoie des notifications.
 * Source : état public publié par rendez-vous-visa.com (lecture automatique autorisée par son robots.txt).
 * GET  /api/visa          état actuel (rafraîchi au plus toutes les 20 s)
 * GET  /api/visa?tick=1   appelé par un planificateur (.github/workflows/visa-alerte.yml)
 * POST /api/visa          { action: subscribe | unsubscribe | test }
 * Clés Redis : visa:state, visa:cron, visa:lock, visa:subs, visa:vapid */
const crypto = require("crypto");
const webpush = require("web-push");
const { fail, db, hobj, send, readBody, sendError } = require("./_lib");

const FEED = "https://rendez-vous-visa.com/api/slots-status.json";
const FRESH = 20e3;          // âge maximum de l'état avant relecture
const REPEAT = 15 * 60e3;    // rappel si le créneau est toujours vu ouvert
const DOWN = 30 * 60e3;      // source muette : on prévient
const AUTO = 20 * 60e3;       // planificateur considéré à l'arrêt au-delà
const MAX_SUBS = 20;
const TLS = { france: "https://visas-fr.tlscontact.com/", germany: "https://visas-de.tlscontact.com/" };
const PUSH_HOSTS = /(^|\.)(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;

const hour = iso => new Date(iso).toLocaleTimeString("fr-FR", { timeZone: "Africa/Tunis", hour: "2-digit", minute: "2-digit" });
const countryName = c => ({ france: "France", germany: "Allemagne" }[c.country] || c.country);
const idOf = endpoint => crypto.createHash("sha256").update(endpoint).digest("hex").slice(0, 32);

async function vapid() {
  const [v] = await db([["GET", "visa:vapid"]]);
  if (v) return JSON.parse(v);
  await db([["SET", "visa:vapid", JSON.stringify(webpush.generateVAPIDKeys()), "NX"]]);
  return JSON.parse((await db([["GET", "visa:vapid"]]))[0]);
}

async function readFeed() {
  const r = await fetch(FEED, { headers: { "User-Agent": "visa-alerte/1.0", Accept: "application/json" }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error("la source a répondu " + r.status);
  const d = await r.json();
  if (!Array.isArray(d.categories) || !d.categories.length) throw new Error("format de la source inconnu");
  return {
    checkedAt: Date.parse(d.last_checked_at) || 0,
    cats: d.categories.map(c => ({
      id: String(c.id), country: String(c.country), center: String(c.center), label: String(c.label),
      status: String(c.status), checkedAt: c.checked_at || null, observedAt: c.observed_at || null,
      page: /^https:\/\/rendez-vous-visa\.com\//.test(c.page_url) ? c.page_url : "https://rendez-vous-visa.com/",
    })),
  };
}

const getSubs = async () => Object.entries(hobj((await db([["HGETALL", "visa:subs"]]))[0])).map(([id, v]) => ({ id, ...JSON.parse(v) }));

async function pushTo(sub, payload, keys) {
  const opts = { vapidDetails: { subject: "https://croquis-express.vercel.app", publicKey: keys.publicKey, privateKey: keys.privateKey }, TTL: 900, urgency: "high", timeout: 5000 };
  for (let i = 0; i < 2; i++) {
    try { await webpush.sendNotification(sub.sub, JSON.stringify(payload), opts); return true; }
    catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) { await db([["HDEL", "visa:subs", sub.id]]); return false; }
      if (i) console.error("Notification refusée", e.statusCode || e.message);
    }
  }
  return false;
}

const slotMessage = cats => ({
  title: "🚨 Rendez-vous visa disponible !",
  body: cats.map(c => `${countryName(c)} · ${c.center} · ${c.label}${c.observedAt ? ` (vu à ${hour(c.observedAt)})` : ""}`).join("\n") + "\nTouche pour ouvrir TLScontact.",
  url: TLS[cats[0].country] || cats[0].page, tag: "rdv-" + cats[0].id, urgent: true,
});

/* Relit la source et prévient les abonnés des ouvertures. */
async function refresh() {
  const [lock, raw] = await db([["SET", "visa:lock", "1", "NX", "EX", 20], ["GET", "visa:state"]]);
  const state = raw ? JSON.parse(raw) : { okAt: Date.now(), checkedAt: 0, cats: [], open: {}, down: false };
  if (!lock) return state;
  const now = Date.now();
  const outbox = [];
  state.readAt = now;
  try {
    const feed = await readFeed();
    Object.assign(state, feed, { error: "" });
    if (now - feed.checkedAt < DOWN) { state.okAt = now; state.down = false; }
  } catch (e) { state.error = e.message; }

  const alerts = [];
  if (!state.error) for (const c of state.cats) {
    const o = state.open[c.id];
    if (c.status === "no_slot") delete state.open[c.id];
    else if (c.status === "available" && (!o || (c.observedAt !== o.seen && now - o.at >= REPEAT))) {
      state.open[c.id] = { seen: c.observedAt, at: now };
      alerts.push(c);
    } // autres états (error, stale…) : on ne sait pas, on garde l'état précédent
  }
  const goneDown = !state.down && now - state.okAt >= DOWN;
  if (goneDown) state.down = true;

  if (alerts.length || goneDown) {
    for (const s of await getSubs()) {
      const mine = alerts.filter(c => s.cats.includes(c.id));
      if (mine.length) outbox.push([s, slotMessage(mine)]);
      if (goneDown) outbox.push([s, { title: "⚠️ Surveillance interrompue", body: "La source ne donne plus de nouvelles depuis 30 minutes. Vérifie toi-même sur TLScontact.", url: "/visa/", tag: "panne" }]);
    }
    if (outbox.length) { const keys = await vapid(); await Promise.all(outbox.map(([s, p]) => pushTo(s, p, keys))); }
  }
  await db([["SET", "visa:state", JSON.stringify(state)]]);
  return state;
}

function checkSub(sub) {
  let host = "";
  try { const u = new URL(sub.endpoint); if (u.protocol === "https:" && !u.port) host = u.hostname; } catch (e) { /* refusé ci-dessous */ }
  if (!PUSH_HOSTS.test(host) || sub.endpoint.length > 1000 || typeof sub.keys?.p256dh !== "string" || typeof sub.keys?.auth !== "string" || sub.keys.p256dh.length > 200 || sub.keys.auth.length > 100) fail(400, "Abonnement aux notifications invalide.");
  return { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } };
}

async function post(b) {
  const sub = checkSub(b.sub || {}), id = idOf(sub.endpoint);
  const [old, count, raw] = await db([["HGET", "visa:subs", id], ["HLEN", "visa:subs"], ["GET", "visa:state"]]);
  if (b.action === "unsubscribe") { await db([["HDEL", "visa:subs", id]]); return { ok: true }; }
  if (b.action === "test") {
    if (!old) fail(404, "Active d'abord les alertes.");
    const ok = await pushTo({ id, sub }, { title: "🔔 Test réussi", body: "Tu recevras l'alerte comme ça dès qu'un rendez-vous s'ouvre.", url: "/visa/", tag: "test" }, await vapid());
    if (!ok) fail(502, "La notification n'est pas partie. Désactive puis réactive les alertes.");
    return { ok };
  }
  if (b.action !== "subscribe") fail(400, "Action inconnue.");
  if (!old && count >= MAX_SUBS) fail(403, "Nombre maximum d'appareils atteint.");
  const state = raw ? JSON.parse(raw) : { cats: [] };
  const cats = state.cats.filter(c => Array.isArray(b.cats) && b.cats.includes(c.id));
  if (!cats.length) fail(400, "Choisis au moins un type de rendez-vous.");
  await db([["HSET", "visa:subs", id, JSON.stringify({ sub, cats: cats.map(c => c.id) })]]);
  // Un créneau déjà ouvert au moment où on s'abonne ne doit pas passer sous silence.
  const before = old ? JSON.parse(old).cats : [];
  const open = cats.filter(c => c.status === "available" && !before.includes(c.id));
  if (open.length) await pushTo({ id, sub }, slotMessage(open), await vapid());
  return { ok: true };
}

module.exports = async function handler(req, res) {
  try {
    if (req.method === "POST") return send(res, 200, await post(await readBody(req)));
    if (req.method !== "GET") fail(405, "Méthode non autorisée.");
    if (new URL(req.url, "http://localhost").searchParams.get("tick")) {
      await db([["SET", "visa:cron", Date.now()]]);
      const s = await refresh();
      return s.error ? send(res, 502, { error: s.error }) : send(res, 200, { ok: true });
    }
    const [raw, cron] = await db([["GET", "visa:state"], ["GET", "visa:cron"]]);
    let s = raw && JSON.parse(raw);
    if (!s || Date.now() - s.readAt > FRESH) s = await refresh();
    return send(res, 200, { cats: s.cats, checkedAt: s.checkedAt, error: s.error || "", down: s.down, auto: Date.now() - Number(cron || 0) < AUTO, vapid: (await vapid()).publicKey });
  } catch (e) { return sendError(res, e); }
};
