// All the DOM of the game. No three.js, no rules, no network: main.js feeds it state and receives handlers.
import { NAME, t, has, lang, setLang, ordinal } from './text.js';

const $ = (id) => document.getElementById(id), one = (sel, root = document) => root.querySelector(sel), all = (sel, root = document) => [...root.querySelectorAll(sel)];
const el = (tag, cls = '', ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids.filter((k) => k != null)); return n; };
const NS = 'http://www.w3.org/2000/svg';
const icon = (id, cls = '') => { const s = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use'); if (cls) s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + id); s.append(u); return s; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const store = { get(k) { try { return JSON.parse(localStorage['debout-' + k]); } catch { return undefined; } }, set(k, v) { try { localStorage['debout-' + k] = JSON.stringify(v); } catch { /* storage blocked */ } } };

export const COLORS = ['#f47a1f', '#22b050', '#eceef0', '#e02424', '#2f62ee', '#9a3fdc'];
export const TRAPS = ['barricade', 'arc', 'smoke', 'oil', 'decouple'];
const COST = { barricade: 30, arc: 35, smoke: 25, oil: 20, decouple: 45 }, COOL = { barricade: 1.5, arc: 4, smoke: 7, oil: 2, decouple: 6 }; // fallbacks; game.cost and game.cool lead
const ARM = 1.1, LANE_X = 3.6;

export function createUI(handlers = {}, { colors = COLORS } = {}) {
  const call = (name, ...a) => handlers[name]?.(...a);
  let cur = 'loading', under = 'menu', muted = false, best = 0, multi = true, L = { phase: 'door' }, E = null, lastFocus = null;

  /* ---------- diffed writes: the DOM is touched only when a value changes ---------- */
  const memo = new Map();
  const set = (key, v, fn) => { if (memo.get(key) !== v) { memo.set(key, v); fn(v); } };
  const text = (id, v) => set('t:' + id, v, () => { $(id).textContent = v; });
  const hide = (id, v) => set('h:' + id, !!v, () => { $(id).hidden = !!v; });

  const chip = (c) => { const i = el('i', 'chip'); i.style.background = colors[c % colors.length] || '#fff'; return i; };
  const replay = (n, cls = 'show') => { n.classList.remove(cls); void n.offsetWidth; n.classList.add(cls); };

  /* ---------- language, sound ---------- */
  function paint() {
    document.documentElement.lang = lang; document.title = NAME; all('h1').forEach((h) => (h.textContent = NAME));
    all('[data-t]').forEach((n) => (n.textContent = t(n.dataset.t))); all('[data-l]').forEach((n) => n.setAttribute('aria-label', t(n.dataset.l)));
    $('lang').textContent = t('lang.to'); $('lang').setAttribute('aria-label', t('lang.label'));
    $('best').textContent = best ? t('menu.best', { n: best }) : t('menu.nobest');
    $('friendsSub').textContent = t(multi ? 'menu.friends.sub' : 'menu.nomulti'); $('friends').disabled = !multi;
    traps.forEach((b, i) => (b.children[2].textContent = t('trap.' + TRAPS[i]))); lanes.forEach((b, i) => b.setAttribute('aria-label', t('sab.lane', { n: i + 1 })));
    memo.clear(); sound(); lobby(); if (E) end(E);
  }
  const sound = () => all('.mute').forEach((b) => { b.setAttribute('aria-pressed', muted); b.setAttribute('aria-label', t(muted ? 'mute.off' : 'mute.on')); });

  /* ---------- screens ---------- */
  function screen(name, opts = {}) {
    const paused = name === 'pause'; $('pause').hidden = !paused; $('help').hidden = true;
    if (paused) { $('pauseT').textContent = t(opts.multi ? 'pause.multi' : 'pause.title'); $('pauseSub').hidden = !opts.multi; lastFocus = document.activeElement; $('resume').focus({ preventScroll: true }); cur = name; return; }
    if (cur === 'pause') lastFocus?.focus?.({ preventScroll: true });
    if (name !== cur && under !== name) { document.activeElement?.blur?.(); if (name === 'play' || name === 'sab') fresh(); }
    cur = under = name; document.body.dataset.screen = name;
  }
  // a new race starts: forget everything the previous one left on screen
  function fresh() {
    memo.clear(); lives = null; $('feed').replaceChildren(); $('sabFeed').replaceChildren(); ['warn', 'watch', 'hint', 'net', 'shieldOn', 'jam'].forEach((i) => ($(i).hidden = true));
    ['big', 'near', 'edge'].forEach((i) => $(i).classList.remove('show')); base = null; note(); choose('barricade');
  }
  function load(p) { const n = Math.round(clamp(p, 0, 1) * 100); set('load', n, () => { $('pct').textContent = n + (lang === 'fr' ? ' %' : '%'); one('#loadBar i').style.transform = `scaleX(${n / 100})`; $('loadBar').setAttribute('aria-valuenow', n); }); }
  function fail(why) { screen('loading'); $('loadRun').hidden = true; $('loadErr').hidden = false; $('loadWhy').textContent = has(why) ? t(why) : why || ''; }

  /* ---------- lobby ---------- */
  function lobby(patch) {
    if (patch) L = { ...L, ...patch };
    const room = L.phase === 'room', busy = L.phase === 'creating' || L.phase === 'joining', p = L.players || [], sab = L.saboteur ?? 'random';
    $('door').hidden = room; $('room').hidden = $('roomFoot').hidden = !room;
    const n = $('note'), msg = L.error ? t(L.error) : busy ? t('lobby.' + L.phase) : L.note ? t(L.note) : ''; n.hidden = !msg; if (n.textContent !== msg) n.textContent = msg; n.className = 'note' + (L.error ? ' err' : busy ? ' wait' : '');
    $('create').disabled = $('join').disabled = busy;
    if (!room) return;
    $('roomCode').replaceChildren(...String(L.code || '').split('').map((c) => el('b', '', c))); $('roomCode').setAttribute('aria-label', `${t('lobby.room')} ${String(L.code || '').split('').join(' ')}`);
    const free = p.length < 3 ? [el('li', 'free', el('i', 'chip'), el('span', '', t('lobby.free')))] : [];
    $('players').replaceChildren(...p.map((q, i) => el('li', '', chip(q.c), el('span', '', q.name), sab === i ? el('em', 'tag', t('lobby.sab')) : null, el('em', '', [q.host ?? i === 0 ? t('lobby.host') : '', i === L.me ? t('lobby.you') : ''].filter(Boolean).join(', ')))), ...free);
    $('pickBox').hidden = $('botsRow').hidden = $('start').hidden = !L.host; $('waitGo').hidden = !!L.host;
    if (L.host) {
      const opts = [['random', t('lobby.random')], ['cpu', t('lobby.cpu')], ...p.map((q, i) => [i, q.name, q.c])], key = JSON.stringify([opts, lang]);
      if ($('pick').dataset.key !== key) { // rebuild only when the list changes, to keep the focus
        $('pick').dataset.key = key; $('pick').replaceChildren(...opts.map(([v, label, c]) => { const r = el('input'); r.type = 'radio'; r.name = 'sab'; r.value = v; r.onchange = () => config({ saboteur: v }); return el('label', '', r, el('span', '', c == null ? null : chip(c), label)); }));
      }
      all('input', $('pick')).forEach((r) => (r.checked = r.value === String(sab))); $('bots').checked = L.bots !== false;
      const runners = p.length - (Number.isInteger(sab) || sab === 'random' ? 1 : 0) + (L.bots !== false ? 1 : 0); $('start').disabled = runners < 1;
      $('who').hidden = runners >= 1; $('who').textContent = t('lobby.need');
    } else { $('who').hidden = false; $('who').textContent = sab === L.me ? t('sab.is.you') : p[sab] ? t('sab.is', { name: p[sab].name }) : t('sab.is.' + (sab === 'cpu' ? 'cpu' : 'random')); }
  }
  const config = (c) => { lobby(c); call('onConfig', { saboteur: L.saboteur ?? 'random', bots: L.bots !== false }); };
  const myName = () => { const n = $('name').value.replace(/\s+/g, ' ').trim().slice(0, 12); if (!n) { lobby({ error: 'err.name' }); $('name').focus(); return ''; } store.set('name', n); lobby({ error: '' }); return n; };
  function join() { const n = myName(); if (!n) return; const c = $('code').value.trim().toUpperCase(); if (!/^[A-Z]{4}$/.test(c)) { lobby({ error: 'err.code' }); $('code').focus(); return; } call('onJoin', n, c); }
  function openLobby(code) { L = { phase: 'door' }; $('name').value ||= store.get('name') || ''; if (code) $('code').value = code; lobby(); screen('lobby'); }

  /* ---------- runner HUD ---------- */
  let lives = null, list = [], watchS = '';
  const runnersOf = (g) => (g.racers || g.runners || []).filter((r) => r.role !== 'saboteur');
  const meOf = (g, rs) => (g.me && typeof g.me === 'object' ? g.me : rs.find((r) => r.me));
  const before = (a, b) => (a.done !== b.done ? (a.done ? -1 : 1) : a.done ? (a.rank || 9) - (b.rank || 9) : a.alive !== b.alive ? (a.alive ? -1 : 1) : b.s - a.s);
  function hud(g, { watch } = {}) {
    const rs = runnersOf(g), me = meOf(g, rs); if (!me) return; const race = Number.isFinite(g.finish), order = [...rs].sort(before), lead = order[0], view = me.alive && !me.done ? me : watch || g.focus || lead;
    set('race', race && rs.length > 1, (v) => $('hud').classList.toggle('race', v)); hide('route', !(race && rs.length > 1)); hide('pos', !(race && rs.length > 1));
    text('m', String(Math.max(0, Math.round(race ? g.finish - view.s : view.s)))); text('mTxt', t(race ? 'hud.tostation' : 'hud.run'));
    const n = clamp(view.lives ?? 3, 0, 3); set('lives', n, () => { all('svg', $('lives')).forEach((s, i) => s.classList.toggle('off', i >= n)); $('lives').setAttribute('aria-label', t('hud.lives', { n })); });
    if (lives !== null && me.lives < lives) flash('hurt'); lives = me.lives;
    set('coins', view.coins || 0, (v) => { one('#coins span').textContent = v; });
    if (race && rs.length > 1) {
      const pos = order.indexOf(view) + 1; set('pos', pos + '/' + rs.length + lang, () => { const p = $('pos'); p.children[0].textContent = pos; p.children[1].textContent = ordinal(pos); p.children[2].textContent = '/ ' + rs.length; p.setAttribute('aria-label', t('hud.pos', { n: pos, o: ordinal(pos), t: rs.length })); });
      if (list.length !== rs.length || list.some((d, i) => d.r !== rs[i])) { all('i', $('route')).forEach((i) => i.remove()); list = rs.map((r) => { const d = el('i', r === me ? 'me' : ''); d.style.background = colors[r.c % colors.length]; one('#route .in').append(d); return { r, d, x: -1 }; }); width = 0; }
      if (!width) width = one('#route .in').clientWidth;
      // the view's dot is at its true place on the line; gaps to the others are stretched x12 so they can be read
      const at = view.s / g.finish; list.forEach((o) => { const x = o.r.done ? 1 : clamp(at + ((o.r.s - view.s) * 12) / g.finish, 0, 1), px = Math.round(x * width); if (px !== o.x) { o.x = px; o.d.style.transform = `translateX(${px}px)`; } const gone = !o.r.alive && !o.r.done; if (gone !== o.gone) { o.gone = gone; o.d.classList.toggle('gone', gone); } });
    }
    const it = (me.alive && me.item) || 'none', off = !me.alive || me.done; hide('item', off);
    set('item', it + lang, () => { const b = $('item'); b.dataset.item = it; b.disabled = it === 'none'; one('use', b).setAttribute('href', '#i-' + it); b.lastElementChild.textContent = it === 'none' ? '' : t('item.' + it); b.setAttribute('aria-label', it === 'none' ? t('hud.noitem') : t('hud.use', { item: t('item.' + it) })); });
    hide('shieldOn', off || !(me.shield > 0));
    watchS = off && view !== me ? t('hud.watch', { name: view.name }) : ''; text('watch', watchS); hide('watch', !watchS);
    warning(g, view);
  }
  let width = 0;
  function warning(g, r) { // nearest trap still ahead that can touch this runner's lane
    let hit = null; if (r.alive && !r.done) for (const k of g.traps || []) { const d = k.s + (k.len || 0) - r.s; if (d < 0 || k.s - r.s > 70 || (k.end != null && g.t > k.end)) continue; if (k.type !== 'smoke' && k.lane !== r.lane) continue; if (!hit || k.s < hit.s) hit = k; }
    hide('warn', !hit); if (!hit) return;
    set('warnT', hit.type + lang, () => { one('#warn .tx span').textContent = t('warn.' + hit.type); one('#warn use').setAttribute('href', '#i-' + hit.type); });
    const born = hit.born ?? hit.arm - ARM, k = clamp((g.t - born) / Math.max(0.1, hit.arm - born), 0, 1); set('warnOn', k >= 1, (v) => $('warn').classList.toggle('on', v)); set('warnK', Math.round((1 - k) * 40), (v) => { one('#warn .bar i').style.transform = `scaleX(${v / 40})`; });
  }
  function flash(kind) { if (kind === 'near') replay($('near')); else if (kind === 'hurt' || kind === 'out') replay($('edge')); }

  /* ---------- messages ---------- */
  const who = (r) => el('span', '', chip(r.c), r.name);
  // toast(['text or key', runner, …]) or toast('feed.hurt', {who: runner, to: runner, n: 5}); kind: '' | 'mine' | 'bad'
  function toast(parts, vars = {}, kind = '') {
    let kids; if (Array.isArray(parts)) { kids = parts.map((x) => (x && typeof x === 'object' ? who(x) : t(x))); if (typeof vars === 'string') kind = vars; }
    else { const mine = vars.who?.me && has(parts + '.me'); if (mine) kind ||= 'mine'; const raw = t(parts + (mine ? '.me' : '')); kids = raw.split(/(\{\w+\})/).map((x) => { const v = vars[x.slice(1, -1)]; return /^\{\w+\}$/.test(x) && v != null ? (typeof v === 'object' ? who(v) : String(v)) : x; }); }
    const box = $(under === 'sab' ? 'sabFeed' : 'feed'), p = el('p', kind, ...kids); box.append(p); while (box.children.length > (under === 'sab' && innerHeight < 760 ? 1 : innerHeight < 560 ? 2 : 3)) box.firstChild.remove(); setTimeout(() => p.remove(), 2800);
  }
  const big = (k, tone = '') => { const b = $('big'); b.textContent = t(String(k)); b.className = 'board ' + tone; replay(b); };
  const net = (k) => { text('net', k ? t(k) : ''); hide('net', !k); };
  let hintT; const hint = (k, ms = 5000) => { clearTimeout(hintT); text('hint', k ? t(k) : ''); hide('hint', !k); if (k) hintT = setTimeout(() => hide('hint', true), ms); };

  /* ---------- saboteur ---------- */
  let trap = 'barricade', base = null, S = null, rows = [], noteT;
  const lanes = all('#lanes button'), map = $('map'), pen = map.getContext('2d');
  const traps = TRAPS.map((type) => { const b = el('button', '', el('span', 'cd'), icon(type), el('span'), el('span', 'c')); b.setAttribute('role', 'radio'); b.onpointerdown = () => choose(type); b.onclick = () => choose(type); $('traps').append(b); return b; });
  function choose(type) { trap = type; traps.forEach((b, i) => { b.setAttribute('aria-checked', TRAPS[i] === type); b.tabIndex = TRAPS[i] === type ? 0 : -1; }); }
  const note = (k) => { clearTimeout(noteT); $('how').textContent = t(k || 'sab.how'); $('how').classList.toggle('no', !!k); if (k) noteT = setTimeout(note, 1300); };
  const state = (g, type) => { const cost = g.cost?.[type] ?? COST[type], cd = Math.max(0, g.cool?.[type] || 0); return { cost, cd, s: cd > 0 ? 'cool' : (g.energy || 0) < cost ? 'poor' : 'ready' }; };
  function lay(lane) { // one tap on a lane = set the chosen trap there
    if (!S || S.jam > 0) return; const { s } = state(S.g, trap), b = lanes[lane]; let no = s === 'ready' ? '' : s;
    if (!no) { const why = call('onTrap', trap, lane); if (typeof why === 'string') no = why; } // game.sabotage() answers true or the reason of the refusal
    b.classList.remove('hit', 'no'); replay(b, no ? 'no' : 'hit'); if (no) note(has('sab.no.' + no) ? 'sab.no.' + no : 'sab.no.place');
  }
  function sab(g) {
    const rs = runnersOf(g), jam = Math.max(0, g.jam || 0); S = { g, jam }; const live = rs.filter((r) => r.alive && !r.done), lead = Math.max(0, ...rs.map((r) => r.s));
    text('goal', Number.isFinite(g.finish) ? t('sab.goal', { n: Math.max(0, Math.round((g.finish - lead) / 5) * 5) }) : '');
    const e = Math.floor(clamp(g.energy || 0, 0, 100)); set('en', e, () => { one('#enBar i').style.transform = `scaleX(${e / 100})`; $('enN').textContent = e; $('enBar').setAttribute('aria-valuenow', e); });
    traps.forEach((b, i) => { const type = TRAPS[i], { cost, cd, s } = state(g, type), k = Math.round(clamp(cd / COOL[type], 0, 1) * 30); set('ts' + i, s + cost + lang, () => { b.dataset.s = s; b.children[3].textContent = cost; b.setAttribute('aria-label', t('trap.aria', { trap: t('trap.' + type), n: cost })); }); set('tc' + i, k, () => { b.children[0].style.transform = `scaleY(${k / 30})`; }); });
    hide('jam', !jam); if (jam) set('jamN', Math.ceil(jam), (v) => { one('#jam b').textContent = v + ' s'; });
    if (rows.length !== rs.length || rows.some((o, i) => o.r !== rs[i]) || !$('runners').children.length) { rows = rs.map((r) => { const hp = el('span', 'hp', icon('life'), icon('life'), icon('life')), st = el('em'), li = el('li', '', chip(r.c), el('span', '', r.name), st, hp); return { r, li, hp, st }; }); $('runners').replaceChildren(...rows.map((o) => o.li)); }
    rows.forEach(({ r, li, hp, st }, i) => set('rn' + i, `${r.lives}${r.alive}${r.done}${lang}`, () => { const n = r.alive || r.done ? r.lives : 0; [...hp.children].forEach((s, j) => s.classList.toggle('off', j >= n)); const gone = !r.alive && !r.done; li.classList.toggle('gone', gone); hp.hidden = gone || r.done; st.textContent = gone ? t('sab.out') : r.done ? t('sab.done') : ''; }));
    draw(g, live, lead);
  }
  let mw = 0, mh = 0; new ResizeObserver(() => { mw = 0; width = 0; }).observe(document.body);
  function draw(g, live, lead) { // schematic: up = ahead, about 110 m, tail of the pack at the bottom
    const dpr = Math.min(2, devicePixelRatio || 1); if (!mw) { mw = map.clientWidth; mh = map.clientHeight; if (!mw) return; map.width = mw * dpr; map.height = mh * dpr; }
    const front = live.length ? Math.max(...live.map((r) => r.s)) : lead, tail = live.length ? Math.min(...live.map((r) => r.s)) : lead, want = Math.max(tail, front - 40) - 10; base = base === null || Math.abs(want - base) > 60 ? want : base + (want - base) * 0.12;
    const span = 110, y = (s) => mh - ((s - base) / span) * mh, cw = mw / 3, bw = Math.min(cw * 0.46, 44), x = (l) => cw * (l + 0.5), inView = (s, len = 0) => s + len > base && s < base + span, c = pen;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, mw, mh);
    c.strokeStyle = '#46535f'; c.lineWidth = 2; for (let l = 0; l < 3; l++) for (const o of [-5, 5]) { c.beginPath(); c.moveTo(x(l) + o, 0); c.lineTo(x(l) + o, mh); c.stroke(); }
    for (const k of g.crossings || []) if (inView(k.s, k.len)) { c.fillStyle = '#4a4f55'; c.fillRect(0, y(k.s + k.len), mw, (k.len / span) * mh); c.strokeStyle = '#ffffffb0'; c.lineWidth = 1.5; c.setLineDash([9, 7]); for (const r of k.roads || []) { c.beginPath(); c.moveTo(0, y(r.s)); c.lineTo(mw, y(r.s)); c.stroke(); } c.setLineDash([]); }
    for (const w of g.wagons || []) if (inView(w.s, w.len)) { const h = (w.len / span) * mh, top = y(w.s + w.len); c.fillStyle = w.type === 'rampdown' || w.type === 'rampup' ? '#5d6c7a' : '#8b9baa'; c.fillRect(x(w.lane) - bw / 2, top + 1, bw, h - 1); }
    c.fillStyle = '#26313b'; for (const o of g.obstacles || []) if (!o.gone && inView(o.s, o.len)) c.fillRect(x(o.lane) - bw / 2 + 4, y(o.s) - 5, bw - 8, 5);
    for (const k of g.traps || []) if (inView(k.s, k.len) && !(g.t > k.end)) { const on = g.t >= k.arm, wide = k.type === 'smoke', h = Math.max(8, ((k.len || 2) / span) * mh), x0 = wide ? 3 : x(k.lane) - cw * 0.42, ww = wide ? mw - 6 : cw * 0.84; c.fillStyle = on ? '#d4202cd9' : '#ffc81480'; c.fillRect(x0, y(k.s) - h, ww, h); c.strokeStyle = on ? '#fff' : '#ffc814'; c.lineWidth = 2; c.strokeRect(x0, y(k.s) - h, ww, h); }
    for (const r of live) { const px = clamp(cw * (1.5 + (r.x ?? (r.lane - 1) * LANE_X) / LANE_X), 10, mw - 10), py = clamp(y(r.s), 10, mh - 9); c.beginPath(); c.arc(px, py, 6.5, 0, 7); c.fillStyle = colors[r.c % colors.length]; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.stroke(); }
  }

  /* ---------- results ---------- */
  function end(r) { // game.result can be passed as is, plus the fields the rules do not know
    r = { ...r, kind: r.kind || r.winner }; E = r; const solo = r.kind === 'solo', ranks = [...(r.ranks || []), ...(r.saboteur ? [{ name: r.saboteur.name || t('lobby.cpu'), c: r.saboteur.c, me: r.saboteur.me, saboteur: true }] : [])], home = ranks.filter((q) => q.done && !q.saboteur); $('endBody').classList.toggle('multi', !solo); $('end').classList.toggle('solo', solo); $('end').dataset.tone = solo || r.won ? 'good' : 'bad';
    $('endTitle').textContent = t(solo ? (r.record ? 'end.record' : 'end.solo') : 'end.' + r.kind); $('verdict').hidden = solo; $('verdict').textContent = t(r.won ? 'end.won' : 'end.lost');
    $('score').hidden = !solo; if (solo) one('#score .flaps').replaceChildren(...String(Math.round(r.score || 0)).padStart(4, '0').split('').map((d) => el('b', '', d)));
    $('endTxt').hidden = solo && (r.record || !r.best); $('endTxt').textContent = solo ? t('end.solo.sub', { n: r.best }) : r.kind === 'saboteur' ? t('end.saboteur.sub') : home.length === 1 ? t('end.runners.one', { name: home[0].name }) : t('end.runners.n', { n: home.length });
    const st = [['end.coins', r.coins], ['end.near', r.near], ['end.traps', r.traps]].filter(([, v]) => v != null); $('stats').hidden = !st.length; $('stats').replaceChildren(...st.map(([k, v]) => el('div', '', el('b', '', String(v)), t(k))));
    $('ranks').hidden = !ranks.length || solo; $('ranks').replaceChildren(...ranks.map((q, i) => el('li', q.me ? 'me' : '', el('span', 'n', q.saboteur ? '' : String(q.rank || i + 1)), chip(q.c), el('span', '', q.name), el('em', q.saboteur ? 'tag' : '', q.saboteur ? t('lobby.sab') : q.done ? t('end.arrived') : Math.round(q.s || 0) + ' m'))));
    const guest = r.multi && !r.host; $('again').hidden = guest; $('again').textContent = t(r.multi ? 'end.rematch' : 'end.again'); $('waitHost').hidden = !guest; $('home').textContent = t(r.multi ? 'end.leave' : 'end.menu');
  }

  /* ---------- buttons, keys ---------- */
  const on = (id, fn) => { $(id).onclick = fn; };
  on('solo', () => call('onSolo')); on('friends', () => openLobby()); on('create', () => { const n = myName(); if (n) call('onCreate', n); }); on('join', join); on('lobbyBack', () => { call('onLeave'); L = { phase: 'door' }; lobby(); screen('menu'); });
  on('invite', () => call('onInvite')); on('start', () => call('onStart', { saboteur: L.saboteur ?? 'random', bots: L.bots !== false })); $('bots').onchange = (e) => config({ bots: e.target.checked });
  $('name').onkeydown = (e) => { if (e.key === 'Enter') e.target.blur(); }; $('code').onkeydown = (e) => { if (e.key === 'Enter') join(); }; // braces matter: returning false would block every other key $('code').oninput = (e) => { e.target.value = e.target.value.replace(/[^a-z]/gi, '').toUpperCase(); };
  on('resume', () => call('onResume')); on('quit', () => call('onQuit')); on('home', () => call('onQuit')); on('again', () => call('onRematch')); all('.pauseBtn').forEach((b) => (b.onclick = () => call('onPause')));
  $('item').addEventListener('pointerdown', (e) => { e.preventDefault(); call('onItem'); }); $('item').addEventListener('click', (e) => e.detail === 0 && call('onItem')); // detail 0 = keyboard or screen reader
  all('.mute').forEach((b) => (b.onclick = () => { muted = !muted; store.set('muted', muted); sound(); call('onMute', muted); }));
  on('lang', () => { setLang(lang === 'fr' ? 'en' : 'fr'); paint(); note(); call('onLang', lang); });
  on('helpBtn', () => { $('help').hidden = false; $('helpX').focus({ preventScroll: true }); }); const closeHelp = () => { $('help').hidden = true; $('helpBtn').focus({ preventScroll: true }); }; on('helpX', closeHelp); $('help').onclick = (e) => e.target.id === 'help' && closeHelp();
  lanes.forEach((b, i) => { b.addEventListener('pointerdown', (e) => { e.preventDefault(); lay(i); }); b.addEventListener('click', (e) => e.detail === 0 && lay(i)); });
  addEventListener('keydown', (e) => {
    if (e.key === 'Tab') { const d = !$('pause').hidden ? $('pause') : !$('help').hidden ? $('help') : null; if (d) { const f = all('button', d), i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); } return; }
    if (!$('help').hidden) { if (e.key === 'Escape') closeHelp(); return; }
    if (e.key === 'Escape') { if (cur === 'pause') call('onResume'); else if (cur === 'play' || cur === 'sab') call('onPause'); return; }
    if (cur !== 'sab' || e.repeat) return; const n = '12345'.indexOf(e.key), l = { ArrowLeft: 0, ArrowDown: 1, ArrowUp: 1, ArrowRight: 2 }[e.key]; if (n >= 0) choose(TRAPS[n]); else if (l != null) { e.preventDefault(); lay(l); }
  });
  document.addEventListener('gesturestart', (e) => e.preventDefault()); // iOS pinch zoom

  muted = !!store.get('muted'); best = store.get('best') || 0; choose(trap); note(); paint();
  return {
    screen, load, fail, lobby, openLobby, hud, sab, toast, big, net, hint, flash, end,
    setBest(n) { best = Math.round(n) || 0; store.set('best', best); $('best').textContent = best ? t('menu.best', { n: best }) : t('menu.nobest'); }, get best() { return best; },
    setMultiplayer(ok) { multi = ok; paint(); }, get muted() { return muted; }, get current() { return cur; }, get code() { return L.code; },
  };
}
