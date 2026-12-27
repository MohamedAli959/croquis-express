"use strict";
/* « Dernier Debout » : met en relation les téléphones d'une partie (la course passe ensuite directement entre eux, en WebRTC).
 * POST { a: create | ice | join | wait | poll | reply | open }  —  clé Redis : jeu:room:CODE (1 h), jeu:ip:… */
const crypto = require("crypto");
const { fail, db, hobj, genCode, send, readBody, sendError } = require("./_lib");

const TTL = 3600, MAX_SDP = 20000, MAX_WAITING = 8;
const room = c => "jeu:room:" + c;
const ipOf = req => String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "local").split(",")[0].trim().slice(0, 64);
const isSdp = s => typeof s === "string" && s.startsWith("v=0") && s.length <= MAX_SDP;

function ice() {
  const e = process.env, list = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
  if (e.TURN_URLS && e.TURN_USERNAME && e.TURN_CREDENTIAL) list.push({ urls: e.TURN_URLS.split(",").map(x => x.trim()).filter(Boolean), username: e.TURN_USERNAME, credential: e.TURN_CREDENTIAL });
  return list;
}
async function limit(req, what, max) {
  const k = `jeu:ip:${what}:${ipOf(req)}`, [n] = await db([["INCR", k]]);
  if (n === 1) await db([["EXPIRE", k, 3600]]);
  if (n > max) fail(429, "Trop d'essais. Réessaie un peu plus tard.");
}
async function load(code) {
  const c = String(code || "").toUpperCase(); if (!/^[A-Z]{4}$/.test(c)) fail(400, "Le code fait 4 lettres.");
  const [h] = await db([["HGETALL", room(c)]]), r = hobj(h); if (!r.key) fail(404, "Aucune partie avec ce code."); return { c, r };
}
const asHost = ({ r }, key) => { const a = Buffer.from(String(key || "").padEnd(32).slice(0, 32)), b = Buffer.from(r.key); if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) fail(403, "Accès refusé."); };

const ACTIONS = {
  async create(b, req) {
    await limit(req, "create", 30); const key = crypto.randomBytes(16).toString("hex");
    for (let i = 0; i < 6; i++) { const c = genCode(), [ok] = await db([["HSETNX", room(c), "key", key]]); if (ok) { await db([["HSET", room(c), "open", "1"], ["EXPIRE", room(c), TTL]]); return { code: c, key, ice: ice() }; } }
    fail(503, "Impossible de créer la partie, réessaie.");
  },
  async ice(b, req) { await limit(req, "join", 80); const { c, r } = await load(b.code); if (r.open !== "1") fail(409, "La course a déjà commencé. Attends la prochaine."); return { code: c, ice: ice() }; },
  async join(b) {
    if (!isSdp(b.offer)) fail(400, "Demande invalide."); const { c, r } = await load(b.code); if (r.open !== "1") fail(409, "La course a déjà commencé. Attends la prochaine.");
    if (Object.keys(r).filter(k => k.startsWith("o:")).length >= MAX_WAITING) fail(429, "Trop de monde à la porte, réessaie.");
    const id = crypto.randomBytes(8).toString("hex"); await db([["HSET", room(c), "o:" + id, b.offer]]); return { id };
  },
  async wait(b) { const { c, r } = await load(b.code), k = "a:" + String(b.id || ""); if (r[k]) await db([["HDEL", room(c), k]]); return { answer: r[k] || null }; },
  async poll(b) {
    const x = await load(b.code); asHost(x, b.key); const ks = Object.keys(x.r).filter(k => k.startsWith("o:"));
    await db([["EXPIRE", room(x.c), TTL], ...ks.map(k => ["HDEL", room(x.c), k])]); return { offers: ks.map(k => ({ id: k.slice(2), offer: x.r[k] })) };
  },
  async reply(b) { const x = await load(b.code); asHost(x, b.key); if (!isSdp(b.answer) || !/^[a-f0-9]{16}$/.test(b.id)) fail(400, "Réponse invalide."); await db([["HSET", room(x.c), "a:" + b.id, b.answer]]); return { ok: true }; },
  async open(b) { const x = await load(b.code); asHost(x, b.key); await db([["HSET", room(x.c), "open", b.open ? "1" : "0"], ["EXPIRE", room(x.c), TTL]]); return { ok: true }; },
};
module.exports = async function handler(req, res) {
  try {
    if (req.method !== "POST") fail(405, "Méthode non autorisée.");
    const b = await readBody(req).catch(() => null); if (!b || typeof b !== "object" || typeof b.a !== "string" || !Object.hasOwn(ACTIONS, b.a)) fail(400, "Action inconnue.");
    return send(res, 200, await ACTIONS[b.a](b, req));
  } catch (e) { return sendError(res, e); }
};
