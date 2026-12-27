// All the DOM of the game. No three.js, no rules, no network: main.js feeds it state and receives handlers.
import { NAME, t, has, lang, setLang, ordinal } from './text.js';
import { progress, PRICES, defiHash } from './progress.js';
import { COLORS } from './course.js';

const $ = (id) => document.getElementById(id), one = (sel, root = document) => root.querySelector(sel), all = (sel, root = document) => [...root.querySelectorAll(sel)];
const el = (tag, cls = '', ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids.filter((k) => k != null)); return n; };
const NS = 'http://www.w3.org/2000/svg';
const icon = (id, cls = '') => { const s = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use'); if (cls) s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + id); s.append(u); return s; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const store = { get(k) { try { return JSON.parse(localStorage['debout-' + k]); } catch { return undefined; } }, set(k, v) { try { localStorage['debout-' + k] = JSON.stringify(v); } catch { /* storage blocked */ } } };

export { COLORS };
export const TRAPS = ['barricade', 'arc', 'smoke', 'oil', 'decouple'];
const COST = { barricade: 30, arc: 35, smoke: 25, oil: 20, decouple: 45 }, COOL = { barricade: 1.5, arc: 4, smoke: 7, oil: 2, decouple: 6 }; // fallbacks; game.cost and game.cool lead
const ARM = 1.1, LANE_X = 3.6, DARK = new Set([3, 4, 5, 9]);

export function createUI(handlers = {}, { colors = COLORS } = {}) {
  const call = (name, ...a) => handlers[name]?.(...a);
  let cur = 'loading', under = 'menu', muted = false, multi = true, L = { phase: 'door' }, E = null, lastFocus = null, rival = null, defi = null, tried = -1, triedT = 0, seed = 0;

  /* ---------- diffed writes: the DOM is touched only when a value changes ---------- */
  const memo = new Map();
  const set = (key, v, fn) => { if (memo.get(key) !== v) { memo.set(key, v); fn(v); } };
  const text = (id, v) => set('t:' + id, v, () => { $(id).textContent = v; });
  const hide = (id, v) => set('h:' + id, !!v, () => { $(id).hidden = !!v; });

  const say = (name, n) => call('onSound', name, n);
  const chip = (c) => { const i = el('i', 'dot'); i.style.background = colors[c % colors.length] || '#fff'; return i; };
  const num = (n) => Math.round(n || 0).toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-GB');
  // 462.3 -> 7:42 ; with tenths 7:42,3
  const clock = (x, fine) => { const d = Math.floor(x * 10 + 1e-6), m = Math.floor(d / 600), q = d % 600; return `${m}:${String(Math.floor(q / 10)).padStart(2, '0')}${fine ? (lang === 'fr' ? ',' : '.') + (q % 10) : ''}`; };
  const km = (m, digits = 1) => (Math.floor(m / 10 ** (3 - digits)) / 10 ** digits).toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const secs = (x) => (Math.round(x * 10) / 10).toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-GB');
  const falls = (n) => t(n > 1 ? 'end.falls' : 'end.falls' + (n || 0), { n });
  const replay = (n, cls = 'show') => { n.classList.remove(cls); void n.offsetWidth; n.classList.add(cls); };

  /* ---------- language, sound ---------- */
  function paint() {
    document.documentElement.lang = lang; document.title = NAME; all('h1').forEach((h) => (h.textContent = NAME));
    all('[data-t]').forEach((n) => (n.textContent = t(n.dataset.t))); all('[data-l]').forEach((n) => n.setAttribute('aria-label', t(n.dataset.l)));
    $('lang').textContent = t('lang.to'); $('lang').setAttribute('aria-label', t('lang.label'));
    meta();
    traps.forEach((b, i) => (b.children[2].textContent = t('trap.' + TRAPS[i]))); lanes.forEach((b, i) => b.setAttribute('aria-label', t('sab.lane', { n: i + 1 })));
    memo.clear(); sound(); lobby(); if (E) end(E); if (defi) showDefi();
  }
  /* everything that shows coins, records, missions and the chosen look */
  function meta() {
    all('.bank').forEach((b) => { one('b', b).textContent = num(progress.coins); b.setAttribute('aria-label', t('menu.bank', { n: progress.coins })); }); const d = progress.day;
    $('soloSub').textContent = progress.best ? t('menu.solo.best', { n: clock(progress.best, true) }) : t('menu.solo.sub'); $('daySub').textContent = d.best ? t('menu.day.best', { n: clock(d.best, true) }) : t('menu.day.sub');
    $('friendsSub').textContent = t(multi ? 'menu.friends.sub' : 'menu.nomulti'); $('friends').disabled = !multi; hood($('menu')); missions($('mis'), progress.missions);
  }
  const missions = (box, list) => box.replaceChildren(...list.map((m) => { const ring = el('span', 'ring', m.done ? icon('check') : null); ring.style.setProperty('--p', (m.n / m.goal) * 100 + '%'); const coin = icon('coin', 'coin'); return el('li', m.done ? 'ok' : '', ring, el('span', '', t('mission.' + m.id) + ' ', m.goal > 1 && !m.done ? el('small', '', `${num(m.n)}/${num(m.goal)}`) : null), el('span', 'n', '+' + m.pay, coin)); }));

  const sound = () => all('.mute').forEach((b) => { b.setAttribute('aria-pressed', muted); b.setAttribute('aria-label', t(muted ? 'mute.off' : 'mute.on')); });

  /* ---------- screens ---------- */
  function screen(name, opts = {}) {
    const paused = name === 'pause'; $('pause').hidden = !paused; $('help').hidden = $('sign').hidden = true;
    if (paused) { $('pauseT').textContent = t(opts.multi ? 'pause.multi' : 'pause.title'); $('pauseSub').hidden = !opts.multi; lastFocus = document.activeElement; $('resume').focus({ preventScroll: true }); cur = name; return; }
    if (cur === 'pause') lastFocus?.focus?.({ preventScroll: true });
    if (name !== cur && under !== name) { document.activeElement?.blur?.(); if (name === 'play' || name === 'sab') fresh(); }
    if (tried >= 0) untry();
    if (name === 'menu') { progress.cancelRun(); rival = null; E = null; meta(); }
    cur = under = name; document.body.dataset.screen = name; if (name === 'menu') hood($('menu'));
  }
  // Call it when a race starts. kind: 'solo' | 'daily' | 'defi' | 'race'; seed: of the course; rival: {name, time} to beat
  function begin({ kind = 'solo', role = 'runner', seed: sd = 0, rival: rv = null } = {}) { E = null; seed = sd; rival = rv; progress.startRun({ kind, role }); fresh(); screen(role === 'saboteur' ? 'sab' : 'play'); }
  // a new race starts: forget everything the previous one left on screen
  function fresh() {
    memo.clear(); $('feed').replaceChildren(); $('sabFeed').replaceChildren(); clearTimeout(hintT); clearTimeout(splashT); $('splash').classList.remove('on'); hintK = ''; wasZip = false; topCombo = 1; kms = 0; kmFalls = 0; hits = null; duels.clear(); clearTimeout(signT); signs.length = 0; signOn = false; tags.forEach((o) => o.n.remove()); tags.clear(); ['warn', 'watch', 'hint', 'net', 'fx', 'jam', 'rival', 'combo', 'aim', 'tired'].forEach((i) => ($(i).hidden = true));
    ['big', 'near', 'edge', 'city'].forEach((i) => $(i).classList.remove('show')); base = null; note(); choose('barricade');
  }
  function load(p) { const n = Math.round(clamp(p, 0, 1) * 100); set('load', n, () => { $('pct').textContent = n + (lang === 'fr' ? ' %' : '%'); one('#loadBar i').style.transform = `scaleX(${n / 100})`; one('#loadBar b').style.left = n + '%'; $('loadBar').setAttribute('aria-valuenow', n); }); }
  function fail(why) { screen('loading'); $('loadRun').hidden = true; $('loadErr').hidden = false; $('loadWhy').textContent = has(why) ? t(why) : why || ''; }

  /* ---------- lobby ---------- */
  function lobby(patch) {
    if (patch) L = { ...L, ...patch };
    const room = L.phase === 'room', busy = L.phase === 'creating' || L.phase === 'joining', p = L.players || [], sab = L.saboteur ?? 'random';
    $('door').hidden = room; $('room').hidden = $('roomFoot').hidden = !room;
    const n = $('note'), msg = L.error ? t(L.error) : busy ? t('lobby.' + L.phase) : L.note ? t(L.note) : ''; n.hidden = !msg; if (n.textContent !== msg) n.textContent = msg; n.className = 'note' + (L.error ? ' err' : busy ? ' wait' : '');
    $('create').disabled = $('join').disabled = busy;
    if (!room) return;
    $('roomCode').textContent = L.code || ''; $('roomCode').setAttribute('aria-label', String(L.code || '').split('').join(' '));
    $('players').replaceChildren(...p.map((q, i) => el('li', '', chip(q.c), el('span', 'nm', q.name), sab === i ? el('em', 'tag', t('lobby.sab')) : null, el('em', '', [q.host ?? i === 0 ? t('lobby.host') : '', i === L.me ? t('lobby.you') : ''].filter(Boolean).join(', ')))));
    if (!p.length) return; hood($('room')); $('cfg').hidden = $('start').hidden = !L.host; $('waitGo').hidden = !!L.host;
    if (L.host) {
      const opts = [['random', t('lobby.random')], ['none', t('lobby.none')], ['cpu', t('lobby.cpu')], ...p.map((q, i) => [i, q.name, q.c])], key = JSON.stringify([opts, lang]);
      if ($('pick').dataset.key !== key) { // rebuild only when the list changes, to keep the focus
        $('pick').dataset.key = key; $('pick').replaceChildren(...opts.map(([v, label, c]) => { const r = el('input'); r.type = 'radio'; r.name = 'sab'; r.value = v; r.onchange = () => config({ saboteur: v }); return el('label', '', r, el('span', '', c == null ? null : chip(c), label)); }));
      }
      all('input', $('pick')).forEach((r) => (r.checked = r.value === String(sab))); $('bots').checked = L.bots === true;
    }
    const [line, ok] = plan(p, sab, L.bots === true, L.me || 0); $('plan').textContent = line; $('start').disabled = !ok;
  }
  // One sentence that says who runs against whom. Returns [sentence, can start]
  function plan(p, sab, bots, me) {
    const n = p.length, other = p.find((_, i) => i !== me)?.name, add = (x) => [bots ? `${x} ${t('plan.bots')}` : x, true];
    if (n === 1 && !bots) return sab === 'cpu' ? [t('plan.cpu1'), true] : [t('plan.alone'), false];
    if (sab === 'none') return n === 1 ? [t('plan.solobots'), true] : add(n === 2 ? t('plan.duel', { a: other }) : t('plan.race', { n }));
    if (sab === 'cpu') return add(n === 1 ? t('plan.cpu1') : t('plan.cpu', { n })); if (n === 1) return [t('plan.random1'), true];
    if (Number.isInteger(sab) && p[sab]) return add(sab === me ? (n === 2 ? t('plan.you1', { a: other }) : t('plan.you', { n: n - 1 })) : t(n === 2 ? 'plan.they1' : 'plan.they', { a: p[sab].name, n: n - 1 }));
    return add(n === 2 ? t('plan.random2', { a: other }) : t('plan.random', { n: n - 1 }));
  }
  const config = (c) => { lobby(c); call('onConfig', { saboteur: L.saboteur ?? 'random', bots: L.bots === true }); };

  /* ---------- hoodie colour: one tap wears it, on the menu and in the room; a locked one is tried on, a second tap buys it ---------- */
  function hood(root, msg = '') {
    const inRoom = root.id === 'room', row = one('.colors', root), now = inRoom ? L.players?.[L.me]?.c ?? 0 : progress.dress.c, taken = new Set(inRoom ? L.players.filter((_, i) => i !== L.me).map((q) => q.c) : []);
    if (!row.children.length) {
      for (let c = 0; c < colors.length; c++) { const b = el('button', DARK.has(c) ? 'dark' : '', el('i')); b.style.setProperty('--c', colors[c]); b.setAttribute('role', 'radio'); b.onclick = () => wear(c, root); row.append(b); }
      row.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const l = all('button', row), i = l.indexOf(document.activeElement); l[(i + d + l.length) % l.length].focus(); });
      row.addEventListener('wheel', (e) => { if (!e.deltaX) row.scrollLeft += e.deltaY; }, { passive: true });
    }
    [...row.children].forEach((b, c) => {
      const no = taken.has(c), shut = !progress.isOpen(c), name = t('color.' + c); b.classList.toggle('no', no); b.classList.toggle('try', c === tried); b.disabled = no; b.setAttribute('aria-checked', c === now); b.setAttribute('aria-label', no ? t('look.taken', { name }) : shut ? t('look.locked', { name, n: PRICES[c] }) : name);
      b.children[0].replaceChildren(...(shut ? [icon('lock')] : c === now ? [icon('check')] : [])); b.children[1]?.remove(); if (shut) b.append(el('span', 'price', String(PRICES[c])));
    });
    if (row.clientWidth && row.dataset.at !== String(now)) { row.dataset.at = now; const b = row.children[now]; row.scrollLeft = b.offsetLeft - row.offsetLeft - (row.clientWidth - b.offsetWidth) / 2; }
    one('.hood p span', root).textContent = msg || t('color.' + now);
  }
  function keep(c, root, msg) { clearTimeout(triedT); tried = -1; progress.setDress({ c }); if (root.id === 'room') L.players[L.me].c = c; call('onDress', { c }, { preview: false }); meta(); hood(root, msg); } // in a room the host's answer has the last word
  function wear(c, root) {
    say('tap'); if (progress.isOpen(c)) { keep(c, root); return; } const miss = PRICES[c] - progress.coins;
    if (miss <= 0 && tried === c) { if (progress.unlock(c)) { say('unlock'); keep(c, root, t('look.done')); } return; }
    clearTimeout(triedT); tried = c; triedT = setTimeout(untry, 5000); hood(root, t(miss > 0 ? 'look.poor' : 'look.buy', { n: num(miss > 0 ? miss : PRICES[c]) })); if (root.id !== 'room') call('onDress', { c }, { preview: true });
  }
  function untry() { clearTimeout(triedT); if (tried < 0) return; tried = -1; const room = L.phase === 'room' && L.players?.length; hood($('menu')); if (room) hood($('room')); else call('onDress', progress.dress, { preview: false }); }

  const myName = () => { const n = $('name').value.replace(/\s+/g, ' ').trim().slice(0, 12); if (!n) { lobby({ error: 'err.name' }); $('name').focus(); return ''; } store.set('name', n); lobby({ error: '' }); return n; };
  function join() { const n = myName(); if (!n) return; const c = $('code').value.trim().toUpperCase(); if (!/^[A-Z]{4}$/.test(c)) { lobby({ error: 'err.code' }); $('code').focus(); return; } call('onJoin', n, c); }
  function openLobby(code) { L = { phase: 'door' }; $('name').value ||= store.get('name') || ''; if (code) $('code').value = code; lobby(); screen('lobby'); }

  /* ---------- runner HUD ---------- */
  let list = [], watchS = '', hintK = '', wasZip = false, splashT = 0, topCombo = 1, kms = 0, kmFalls = 0, hits = null, blown = false; const duels = new Map();
  const fell = (r) => r.falls ?? r.st?.hits ?? 0, KM10 = 10000;
  const runnersOf = (g) => (g.racers || g.runners || []).filter((r) => r.role !== 'saboteur');
  const meOf = (g, rs) => (g.me && typeof g.me === 'object' ? g.me : rs.find((r) => r.me));
  const before = (a, b) => (a.done !== b.done ? (a.done ? -1 : 1) : a.done ? (a.rank || 9) - (b.rank || 9) : a.alive !== b.alive ? (a.alive ? -1 : 1) : b.s - a.s);
  function hud(g, { watch } = {}) {
    const rs = runnersOf(g), me = meOf(g, rs); if (!me) return; const full = Number.isFinite(g.finish) ? g.finish : KM10, many = rs.length > 1, order = [...rs].sort(before), view = me.alive && !me.done ? me : watch || g.focus || order[0];
    hide('pos', !many); const run = clamp(view.s, 0, full); text('m', km(run, 2)); text('mTxt', t('hud.of')); set('clock', Math.floor(me.done ? me.time ?? me.doneAt ?? g.t : g.t), (v) => { $('clock').textContent = clock(Math.max(0, v)); });
    const f = fell(me); if (hits !== null && f > hits) flash('hurt'); hits = f; const k = Math.floor(me.s / 1000); if (k > kms) { if (f === kmFalls) progress.track('clean'); kms = k; kmFalls = f; }
    set('coins', view.coins || 0, (v) => { one('#coins span').textContent = v; });
    const mul = clamp(Math.floor(me.combo || 1), 1, 5); topCombo = Math.max(topCombo, mul); hide('combo', mul < 2 || !me.alive); set('combo', mul, () => { const b = $('combo'); one('b', b).textContent = 'x' + mul; b.setAttribute('aria-label', t('hud.combo', { n: mul })); all('i', b).forEach((x, i) => x.classList.toggle('on', i < mul)); if (mul > (memo.get('mul') || 1)) { replay(b, 'up'); progress.track('combo', mul); say('combo', mul); } memo.set('mul', mul); });
    // solo: against a friend's time, else against my own best; the ghost runs at an even pace
    const mark = many ? null : rival?.time ? rival : progress.runKind === 'daily' ? (progress.day.best ? { time: progress.day.best } : null) : progress.runKind === 'solo' && progress.best ? { time: progress.best } : null; hide('rival', !mark || me.done);
    if (mark) { const gap = Math.round((me.s - full * clamp(g.t / mark.time, 0, 1)) / 5) * 5; set('rival', gap + lang, () => { const [a, b] = $('rival').children; a.textContent = `${mark === rival ? rival.name || t('defi.friend') : t('hud.best')} ${clock(mark.time)}`; b.textContent = t(gap >= 0 ? 'hud.behind' : 'hud.ahead', { n: num(Math.abs(gap)) }); $('rival').classList.toggle('ok', gap >= 0); }); }
    const goal = g.goal > 0 && g.saboteur && !g.saboteur.none ? g.goal : 0; hide('aim', !goal); if (goal) set('aim', (g.falls || 0) + '/' + goal + lang, () => { one('#aim span').textContent = t('hud.goal', { n: g.falls || 0, g: goal }); });
    if (many && me.alive && !me.done) for (const o of rs) if (o !== me && o.alive && !o.done) { const d = me.s - o.s, was = duels.get(o) || 0, now = d > 2 ? 1 : d < -2 ? -1 : was; if (now !== was) { duels.set(o, now); if (was) { if (now > 0) progress.track('pass'); toast(now > 0 ? 'feed.pass' : 'feed.passed', { who: { name: o.name, c: o.c } }, now > 0 ? 'mine' : ''); } } }
    cable(g, me);
    {
      const pos = order.indexOf(view) + 1; if (many) set('pos', pos + '/' + rs.length + lang, () => { const p = $('pos'); p.children[0].textContent = pos; p.children[1].textContent = ordinal(pos); p.children[2].textContent = '/ ' + rs.length; p.setAttribute('aria-label', t('hud.pos', { n: pos, o: ordinal(pos), t: rs.length })); });
      if (list.length !== rs.length || list.some((d, i) => d.r !== rs[i])) { all('i', $('route')).forEach((i) => i.remove()); list = rs.map((r) => { const d = el('i', r === me ? 'me' : ''); d.style.background = colors[r.c % colors.length]; one('#route .in').append(d); return { r, d, x: -1 }; }); width = 0; }
      if (!width) width = one('#route .in').clientWidth;
      set('done', Math.round((run / full) * width), (v) => { one('#route .done').style.transform = `scaleX(${v / Math.max(1, width)})`; all('#route .st').forEach((n, i) => n.classList.toggle('on', i * 2000 <= run)); $('route').setAttribute('aria-label', t('hud.route', { n: km(run, 1) })); });
      // the view's dot is at its true place on the line; the others are at theirs too, pushed apart a little so close runners can be told apart
      const at = run / full, near = 22 / Math.max(1, width); list.forEach((o) => { const x = o.r.done ? 1 : clamp(at + (o.r.s - view.s) / full + near * Math.tanh((o.r.s - view.s) / 60), 0, 1), px = Math.round(x * width); if (px !== o.x) { o.x = px; o.d.style.transform = `translateX(${px}px)`; } const gone = !o.r.alive && !o.r.done; if (gone !== o.gone) { o.gone = gone; o.d.classList.toggle('gone', gone); } });
    }
    const it = (me.alive && me.item) || 'none', off = !me.alive || me.done; hide('item', off); const pain = me.glue > 0 ? 'glue' : me.paint > 0 ? 'paint' : '', fx = off ? '' : pain || (me.shield > 0 ? 'shield' : ''); const tired = off ? 0 : clamp(me.tired > 1 ? me.tired / 5 : me.tired || 0, 0, 1), puff = tired > 0.03 && !fx; if (blown && tired < 0.8) say('breath'); blown = tired >= 0.8; hide('tired', !puff); if (puff) set('tired', Math.round((1 - tired) * 40), (v) => { one('#tired i').style.transform = `scaleX(${v / 40})`; });
    hide('fx', !fx); if (fx) set('fx', fx + lang, () => { one('#fx use').setAttribute('href', '#i-' + fx); one('#fx span').textContent = t(pain ? 'hud.' + fx : 'item.shield'); $('fx').classList.toggle('bad', !!pain); });
    set('item', it + lang, () => { const b = $('item'); b.dataset.item = it; b.disabled = it === 'none'; one('use', b).setAttribute('href', '#i-' + it); b.lastElementChild.textContent = it === 'none' ? '' : t('item.' + it); b.setAttribute('aria-label', it === 'none' ? t('hud.noitem') : t('hud.use', { item: t('item.' + it) })); });
    watchS = off && view !== me ? t('hud.watch', { name: view.name }) : ''; text('watch', watchS); hide('watch', !watchS);
    warning(g, view);
  }
  let width = 0;
  // the first times only: when to jump for the handle, then how to let go
  function cable(g, me) {
    const zip = me.zip > 0; if (zip && !wasZip) { progress.see('cable'); if (progress.seen('cable') <= 2) hint('hud.zip', 3000); else hint(null); } wasZip = zip; if (zip || !me.alive || me.done || progress.seen('cable') >= 3) return;
    const near = (g.cables || []).find((k) => k.lane === me.lane && k.s - me.s > -4 && k.s - me.s < 26); if (near) { if (hintK !== 'hud.cable') hint('hud.cable', 60000); } else if (hintK === 'hud.cable') hint(null);
  }
  function warning(g, r) { // the nearest trap ahead: loud when it is in my lane, quiet otherwise; the three little lanes say where
    let hit = null, own = false; if (r.alive && !r.done) for (const k of g.traps || []) { if (k.s + (k.len || 0) < r.s || k.s - r.s > 75 || (k.end != null && g.t > k.end)) continue; const o = k.type === 'smoke' || k.lane === r.lane; if (!hit || (o && !own) || (o === own && k.s < hit.s)) { hit = k; own = o; } }
    hide('warn', !hit); if (!hit) return; const wide = hit.type === 'smoke';
    set('warnT', hit.type + hit.lane + own + lang, () => { one('#warn b').textContent = `${t('warn.name.' + hit.type)} ${t('lane.' + (wide ? 'all' : hit.lane))}`; const n = one('#warn small'); n.hidden = !own; n.textContent = own ? t('warn.' + hit.type) : ''; all('.lanes3 i', $('warn')).forEach((x, i) => x.classList.toggle('hit', wide || i === hit.lane)); $('warn').classList.toggle('far', !own); });
    const born = hit.born ?? hit.arm - ARM, k = clamp((g.t - born) / Math.max(0.1, hit.arm - born), 0, 1); set('warnOn', k >= 1 && own, (v) => $('warn').classList.toggle('on', v)); set('warnK', Math.round((1 - k) * 40), (v) => { one('#warn .tk i').style.transform = `scaleX(${v / 40})`; });
  }
  /* Every frame: [{i, name, c, x, y, off, dist}] ; x, y = screen pixels just above the runner's head; off = false on screen, true (or 'ahead' / 'behind') outside; dist = metres, + ahead. */
  const tags = new Map(); let tagT = 0;
  function arrows(l = []) {
    const now = performance.now(), ease = 1 - Math.exp(-Math.min(0.1, (now - tagT) / 1000) * 12), W = innerWidth, H = innerHeight, flat = W > H && H < 561, fresh_ = now - tagT > 500; tagT = now;
    const ups = l.some((o) => o.off && o.off !== 'behind' && (o.off === 'ahead' || o.dist >= 0)) ? 28 : 0, show = under === 'play' || under === 'sab' ? [...l].sort((a, b) => Math.abs(a.dist) - Math.abs(b.dist)).slice(0, 5) : [], top = flat ? 112 : 244, low = H - 40, rows = { up: [], down: [] };
    for (const o of show) {
      let g = tags.get(o.i); if (!g) { const n = el('div', '', el('i'), el('span'), el('em')); $('arrows').append(n); tags.set(o.i, (g = { n, x: null, w: 0, key: '' })); }
      const side = !o.off ? 'on' : o.off === 'behind' || (o.off !== 'ahead' && o.dist < 0) ? 'down' : 'up', d = Math.round(o.dist), key = [o.name, o.c, side, d].join('|');
      if (key !== g.key) { if (g.side !== side || g.name !== o.name || String(d).length !== g.dl) g.w = 0; g.key = key; g.side = side; g.name = o.name; g.dl = String(d).length; g.n.className = side; g.n.style.setProperty('--c', colors[o.c] || '#fff'); g.n.children[1].textContent = o.name; g.n.children[2].textContent = `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d)} m`; }
      if (!g.w) g.w = g.n.offsetWidth; const x1 = W - 10 - g.w; let tx, ty; g.live = true;
      if (side === 'on') { tx = clamp(o.x - g.w / 2, 10, x1); ty = clamp(o.y - 36, top + ups, low); if (ty > H - 150) tx = Math.min(tx, W - 122 - g.w); }
      else { // edge arrows share short rows, side by side: never one over the other, never over the item button
        const max = side === 'down' ? W - 122 - g.w : x1, row = rows[side]; tx = clamp(o.x - g.w / 2, 12, Math.max(12, max)); let k = 0; for (; k < 4; k++) { const at = row.filter((q) => q.k === k), free = (x) => at.every((q) => x + g.w + 6 < q.x || x > q.x + q.w + 6); if (free(tx)) break; const c = at.flatMap((q) => [q.x + q.w + 7, q.x - g.w - 7]).filter((x) => x >= 12 && x <= max && free(x)).sort((a, b) => Math.abs(a - tx) - Math.abs(b - tx))[0]; if (c !== undefined) { tx = c; break; } } row.push({ x: tx, w: g.w, k }); ty = side === 'down' ? low - k * 28 : top + k * 28;
      }
      if (g.x === null || fresh_) { g.x = tx; g.y = ty; } else { g.x += (tx - g.x) * ease; g.y += (ty - g.y) * ease; } const pos = `translate(${g.x.toFixed(1)}px,${g.y.toFixed(1)}px)`; if (pos !== g.pos) { g.pos = pos; g.n.style.transform = pos; }
    }
    for (const [i, g] of tags) { if (!g.live) { g.n.remove(); tags.delete(i); } g.live = false; }
  }
  const splash = (sec = 3, c = 7) => { const n = $('splash'); n.style.setProperty('--c', colors[c] || (/^#/.test(c) ? c : colors[7])); n.classList.add('on'); clearTimeout(splashT); splashT = setTimeout(() => n.classList.remove('on'), Math.max(0, sec - 0.5) * 1000); };
  // banners wait for each other: ui.city('port', 2000) at a gate, ui.city('evening' | 'night' | 'morning') for the light, ui.stage('boat' | 'bus' | 'train' | 'tram') when the roofs change
  const signs = []; let signOn = false, signT = 0;
  function sign() { const q = signs.shift(); signOn = !!q; if (!q) return; const n = $('city'), [, pic, b, small] = n.children; n.classList.toggle('veh', !!q.pic); if (q.pic) one('use', pic).setAttribute('href', '#i-' + q.pic); b.textContent = q.text; small.textContent = q.small; replay(n); signT = setTimeout(sign, 2900); }
  const post = (q) => { signs.push(q); if (signs.length > 2) signs.shift(); if (!signOn) sign(); };
  const city = (k, m) => post({ text: has('city.' + k) ? t('city.' + k) : k, small: m ? t('hud.km', { n: Math.round(m / 1000) }) : '' });
  const stage = (k) => { if (under === 'play') progress.track(k); post({ text: t('stage.' + k), small: '', pic: k }); };
  function flash(kind) { if (kind === 'near') replay($('near')); else if (kind === 'hurt' || kind === 'out') replay($('edge')); }

  /* ---------- messages ---------- */
  const who = (r) => el('span', '', chip(r.c), r.name);
  // toast(['text or key', runner, …]) or toast('feed.hurt', {who: runner, to: runner, n: 5}); kind: '' | 'mine' | 'bad'
  function toast(parts, vars = {}, kind = '') {
    let kids; if (Array.isArray(parts)) { kids = parts.map((x) => (x && typeof x === 'object' ? who(x) : t(x))); if (typeof vars === 'string') kind = vars; }
    else { const mine = vars.who?.me && has(parts + '.me'), hit = !mine && vars.to?.me && has(parts + '.to'); if (mine) kind ||= 'mine'; if (hit) kind = 'bad'; const raw = t(parts + (mine ? '.me' : hit ? '.to' : '')); kids = raw.split(/(\{\w+\})/).map((x) => { const v = vars[x.slice(1, -1)]; return /^\{\w+\}$/.test(x) && v != null ? (typeof v === 'object' ? who(v) : String(v)) : x; }); }
    const box = $(under === 'sab' ? 'sabFeed' : 'feed'), p = el('p', kind, ...kids); box.append(p); while (box.children.length > (under === 'sab' && innerHeight < 760 ? 1 : innerHeight < 560 ? 1 : 2)) box.firstChild.remove(); setTimeout(() => p.remove(), 2800);
  }
  const big = (k, tone = '') => { const b = $('big'); b.textContent = t(String(k)); b.className = tone; replay(b); };
  let tellT; const net = (k) => { clearTimeout(tellT); text('net', k ? t(k) : ''); hide('net', !k); };
  const tell = (k, ms = 3500) => { net(k); tellT = setTimeout(() => net(null), ms); };
  let hintT; const hint = (k, ms = 5000) => { clearTimeout(hintT); hintK = k || ''; text('hint', k ? t(k) : ''); hide('hint', !k); if (k) hintT = setTimeout(() => { hintK = ''; hide('hint', true); }, ms); };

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
    text('goal', g.goal ? t('sab.aim', { g: g.goal }) : ''); set('tally', (g.falls || 0) + '/' + (g.goal || 0) + '/' + Math.floor(lead / 100) + lang, () => { const [a, b] = $('tally').children; a.textContent = g.goal ? t('sab.count', { n: g.falls || 0, g: g.goal }) : ''; b.textContent = Number.isFinite(g.finish) ? t('sab.left', { n: km(Math.max(0, g.finish - lead), 1) }) : ''; });
    const e = Math.floor(clamp(g.energy || 0, 0, 100)); set('en', e, () => { one('#enBar i').style.transform = `scaleX(${e / 100})`; $('enN').textContent = e; $('enBar').setAttribute('aria-valuenow', e); });
    traps.forEach((b, i) => { const type = TRAPS[i], { cost, cd, s } = state(g, type), k = Math.round(clamp(cd / COOL[type], 0, 1) * 30); set('ts' + i, s + cost + lang, () => { b.dataset.s = s; b.children[3].textContent = cost; b.setAttribute('aria-label', t('trap.aria', { trap: t('trap.' + type), n: cost })); }); set('tc' + i, k, () => { b.children[0].style.transform = `scaleY(${k / 30})`; }); });
    hide('jam', !jam); if (jam) set('jamN', Math.ceil(jam), (v) => { one('#jam b').textContent = v + ' s'; });
    if (rows.length !== rs.length || rows.some((o, i) => o.r !== rs[i]) || !$('runners').children.length) { rows = rs.map((r) => { const st = el('em'), li = el('li', '', chip(r.c), el('span', 'nm', r.name), st); return { r, li, st }; }); $('runners').replaceChildren(...rows.map((o) => o.li)); }
    rows.forEach(({ r, li, st }, i) => set('rn' + i, `${fell(r)}${r.alive}${r.done}${lang}`, () => { li.classList.toggle('gone', !r.alive); const n = fell(r); st.textContent = r.done ? t('sab.done') : n === 1 ? t('sab.falls1') : t('sab.falls', { n }); }));
    draw(g, live, lead);
  }
  let mw = 0, mh = 0; new ResizeObserver(() => { mw = 0; width = 0; }).observe(document.body);
  function draw(g, live, lead) { // schematic: up = ahead, about 110 m, tail of the pack at the bottom
    const dpr = Math.min(2, devicePixelRatio || 1); if (!mw) { mw = map.clientWidth; mh = map.clientHeight; if (!mw) return; map.width = mw * dpr; map.height = mh * dpr; }
    const front = live.length ? Math.max(...live.map((r) => r.s)) : lead, tail = live.length ? Math.min(...live.map((r) => r.s)) : lead, want = Math.max(tail, front - 40) - 10; base = base === null || Math.abs(want - base) > 60 ? want : base + (want - base) * 0.12;
    const span = 110, y = (s) => mh - ((s - base) / span) * mh, cw = mw / 3, bw = Math.min(cw * 0.46, 44), x = (l) => cw * (l + 0.5), inView = (s, len = 0) => s + len > base && s < base + span, c = pen;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, mw, mh);
    c.strokeStyle = '#4b5484'; c.lineWidth = 2; for (let l = 0; l < 3; l++) for (const o of [-5, 5]) { c.beginPath(); c.moveTo(x(l) + o, 0); c.lineTo(x(l) + o, mh); c.stroke(); }
    for (const k of g.crossings || []) if (inView(k.s, k.len)) { c.fillStyle = '#555a68'; c.fillRect(0, y(k.s + k.len), mw, (k.len / span) * mh); c.strokeStyle = '#ffffffb0'; c.lineWidth = 1.5; c.setLineDash([9, 7]); for (const r of k.roads || []) { c.beginPath(); c.moveTo(0, y(r.s)); c.lineTo(mw, y(r.s)); c.stroke(); } c.setLineDash([]); }
    for (const w of g.wagons || []) if (inView(w.s, w.len)) { const h = (w.len / span) * mh, top = y(w.s + w.len); c.fillStyle = w.type === 'rampdown' || w.type === 'rampup' ? '#7a83ad' : '#aab3d6'; c.fillRect(x(w.lane) - bw / 2, top + 1, bw, h - 1); }
    c.fillStyle = '#1c2142'; for (const o of g.obstacles || []) if (!o.gone && inView(o.s, o.len)) c.fillRect(x(o.lane) - bw / 2 + 4, y(o.s) - 5, bw - 8, 5);
    for (const k of g.traps || []) if (inView(k.s, k.len) && !(g.t > k.end)) { const on = g.t >= k.arm, wide = k.type === 'smoke', h = Math.max(8, ((k.len || 2) / span) * mh), x0 = wide ? 3 : x(k.lane) - cw * 0.42, ww = wide ? mw - 6 : cw * 0.84; c.fillStyle = on ? '#d42349e0' : '#ffbe3d85'; c.fillRect(x0, y(k.s) - h, ww, h); c.strokeStyle = on ? '#fff' : '#ffbe3d'; c.lineWidth = 2; c.strokeRect(x0, y(k.s) - h, ww, h); }
    for (const r of live) { const px = clamp(cw * (1.5 + (r.x ?? (r.lane - 1) * LANE_X) / LANE_X), 10, mw - 10), py = clamp(y(r.s), 10, mh - 9); c.beginPath(); c.arc(px, py, 6.5, 0, 7); c.fillStyle = colors[r.c % colors.length]; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.stroke(); }
  }

  /* ---------- results ---------- */
  // game.result as is (time in seconds when the 10 km are finished), plus multi, host, goal, falls. Closes the run in progress.js.
  function end(r) {
    if (E !== r) {
      r = { ...r }; r.solo = !r.multi && r.kind !== 'race'; const own = (r.ranks || []).find((q) => q.me); r.time = own ? (own.done ? own.time ?? r.time ?? own.doneAt : 0) : 0; r.metres = own?.s ?? 0; r.fell = own ? fell(own) : null; r.combo ??= topCombo;
      r.pg = r.pg || progress.endRun({ time: r.time, falls: r.fell || 0, coins: r.earned ?? r.coins ?? 0, won: own ? !!own.done && r.winner !== 'saboteur' && (own.rank === 1 || r.ranks[0] === own) : !!r.won }) || { earned: 0, bonus: 0, done: [], record: false, before: 0, best: progress.best, missions: progress.missions, bank: progress.coins }; r.rival = rival; if (r.solo) r.kind = r.pg.kind || r.kind; E = r;
    }
    const { solo, pg } = r, ranks = [...(r.ranks || []), ...(r.saboteur ? [{ name: r.saboteur.name || t('lobby.cpu'), c: r.saboteur.c, me: r.saboteur.me, saboteur: true }] : [])], runners = ranks.filter((q) => !q.saboteur), me = runners.find((q) => q.me), first = runners[0], hit = r.falls ?? r.saboteur?.hits ?? 0, home = runners.some((q) => q.done);
    $('end').classList.toggle('solo', solo); for (const [id, v] of [['score', solo], ['ranks', !solo], ['endMis', solo || pg.done.length]]) $(id).hidden = !v; $('rec').hidden = !(pg.record && pg.before);
    let title, sub = '';
    if (solo) {
      title = !r.time ? 'end.stop' : r.kind === 'daily' ? 'end.day' : 'end.solo'; $('score').replaceChildren(r.time ? clock(r.time, true) : km(r.metres, 2), ...(r.time ? [] : [el('small', '', 'km')]));
      if (r.time && r.rival?.time) { const d = r.rival.time - r.time, name = r.rival.name || t('defi.friend'); sub = t(d > 0 ? 'end.beat' : 'end.miss', { name, n: secs(Math.abs(d)) }); } else if (r.time && !pg.record && pg.best) sub = r.time - pg.best < 60 ? t('end.gap', { n: secs(r.time - pg.best) }) : t('end.best', { n: clock(pg.best, true) }); else if (r.time && !pg.before && r.kind !== 'defi') sub = t('end.first'); else if (!r.time && pg.best) sub = t('end.best', { n: clock(pg.best, true) });
    } else if (r.saboteur) { const won = r.winner === 'saboteur' ? 'saboteur' : 'runners'; title = 'end.' + won; sub = r.goal ? t(`end.${won}.sub`, { n: hit, g: r.goal }) : ''; }
    else { title = (runners.length === 2 ? 'end.duel.' : 'end.race.') + (me && me === first ? 'won' : 'lost'); if (!home) sub = t('end.nobody'); else if (me && runners.length > 2) { const n = runners.indexOf(me) + 1; sub = t('end.race.sub', { n, o: ordinal(n), t: runners.length }); } }
    $('endTitle').textContent = t(title, { name: first?.name }); $('endTxt').textContent = sub; $('endTxt').hidden = !sub; $('mine').textContent = solo && r.fell !== null ? falls(r.fell) : '';
    one('#gain b span').textContent = t('end.earned', { n: num(pg.earned + pg.bonus) }); $('cmb').textContent = r.combo > 1 ? t('end.combo', { n: r.combo }) : ''; $('cmb').hidden = !(r.combo > 1); $('bankTxt').textContent = t('end.bank', { n: num(pg.bank) });
    missions($('endMis'), solo ? pg.missions : pg.missions.filter((m) => m.done));
    $('ranks').replaceChildren(...ranks.map((q, i) => { const at = q.done ? q.time ?? q.doneAt : 0; return el('li', q.me ? 'me' : '', el('span', 'n', q.saboteur ? '' : String(q.rank || i + 1)), chip(q.c), el('span', 'nm', q.name), q.saboteur ? el('em', 'tag', t('lobby.sab')) : el('em', '', falls(fell(q))), q.saboteur ? null : el('b', '', at ? clock(at, true) : km(q.s || 0) + ' km')); }));
    const guest = r.multi && !r.host; $('again').hidden = guest; $('again').textContent = t(r.multi ? 'end.rematch' : 'end.again'); $('waitHost').hidden = !guest; $('chal').hidden = !solo || !r.time; $('home').textContent = t(r.multi ? 'end.leave' : 'end.menu'); $('home').classList.toggle('w', !solo || !r.time);
  }
  function challenge() { const name = store.get('name'); if (!name) { $('sign').hidden = false; $('signName').focus(); return; } const d = { seed, time: Math.floor(E.time * 10 + 1e-6) / 10, name }; call('onChallenge', { ...d, url: location.origin + location.pathname + defiHash(d), text: t('defi.share', { n: clock(d.time, true), game: NAME }) }); }
  function showDefi() { $('defiT').textContent = defi.name ? t('defi.title', { name: defi.name }) : t('defi.anon'); $('defiN').textContent = defi.time ? t('defi.goal', { n: clock(defi.time, true) }) : t('defi.goal.old'); $('defi').hidden = false; }
  const openDefi = (d) => { defi = d; showDefi(); $('defiGo').focus({ preventScroll: true }); }; // {seed, time, name} from readDefi(location.hash)

  /* ---------- buttons, keys ---------- */
  const on = (id, fn) => { $(id).onclick = fn; };
  for (const id of ['solo', 'day', 'friends', 'helpBtn', 'again', 'home', 'start', 'create']) $(id).addEventListener('click', () => say('tap'));
  on('solo', () => call('onSolo')); on('day', () => call('onDaily', { seed: progress.day.seed, key: progress.day.key }));
  on('chal', challenge); on('signNo', () => { $('sign').hidden = true; }); on('signOk', () => { const n = $('signName').value.replace(/\s+/g, ' ').trim().slice(0, 12); if (!n) { $('signName').focus(); return; } store.set('name', n); $('sign').hidden = true; challenge(); }); $('signName').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('signOk').click(); });
  on('defiGo', () => { const d = defi; defi = null; $('defi').hidden = true; call('onDefi', d); }); on('defiNo', () => { defi = null; $('defi').hidden = true; }); on('friends', () => openLobby()); on('create', () => { const n = myName(); if (n) call('onCreate', n); }); on('join', join); on('lobbyBack', () => { call('onLeave'); L = { phase: 'door' }; lobby(); screen('menu'); });
  on('invite', () => call('onInvite')); on('start', () => call('onStart', { saboteur: L.saboteur ?? 'random', bots: L.bots === true })); $('bots').onchange = (e) => config({ bots: e.target.checked });
  $('name').onkeydown = (e) => { if (e.key === 'Enter') e.target.blur(); }; $('code').onkeydown = (e) => { if (e.key === 'Enter') join(); };
  // braces matter: returning false would block every other key
  $('code').oninput = (e) => { e.target.value = e.target.value.replace(/[^a-z]/gi, '').toUpperCase(); };
  on('resume', () => call('onResume')); on('quit', () => call('onQuit')); on('home', () => call('onQuit')); on('again', () => call('onRematch')); all('.pauseBtn').forEach((b) => (b.onclick = () => call('onPause')));
  $('item').addEventListener('pointerdown', (e) => { e.preventDefault(); call('onItem'); }); $('item').addEventListener('click', (e) => e.detail === 0 && call('onItem')); // detail 0 = keyboard or screen reader
  all('.mute').forEach((b) => (b.onclick = () => { muted = !muted; store.set('muted', muted); sound(); call('onMute', muted); }));
  on('lang', () => { setLang(lang === 'fr' ? 'en' : 'fr'); paint(); note(); call('onLang', lang); });
  on('helpBtn', () => { $('help').hidden = false; $('helpX').focus({ preventScroll: true }); }); const closeHelp = () => { $('help').hidden = true; $('helpBtn').focus({ preventScroll: true }); }; on('helpX', closeHelp); $('help').onclick = (e) => e.target.id === 'help' && closeHelp();
  lanes.forEach((b, i) => { b.addEventListener('pointerdown', (e) => { e.preventDefault(); lay(i); }); b.addEventListener('click', (e) => e.detail === 0 && lay(i)); });
  addEventListener('keydown', (e) => {
    if (e.key === 'Tab') { const d = ['pause', 'help', 'defi', 'sign'].map($).find((n) => !n.hidden); if (d) { const f = all('button, input', d), i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); } return; }
    if (!$('help').hidden) { if (e.key === 'Escape') closeHelp(); return; }
    if (e.key === 'Escape') { if (cur === 'pause') call('onResume'); else if (cur === 'play' || cur === 'sab') call('onPause'); return; }
    if (cur !== 'sab' || e.repeat) return; const n = '12345'.indexOf(e.key), l = { ArrowLeft: 0, ArrowDown: 1, ArrowUp: 1, ArrowRight: 2 }[e.key]; if (n >= 0) choose(TRAPS[n]); else if (l != null) { e.preventDefault(); lay(l); }
  });
  document.addEventListener('gesturestart', (e) => e.preventDefault()); // iOS pinch zoom

  muted = !!store.get('muted'); progress.onMission = (m) => { toast('feed.mission', { n: m.pay }, 'mine'); say('mission'); call('onMission', m); }; choose(trap); note(); paint();
  return {
    screen, load, fail, lobby, openLobby, hud, sab, toast, big, net, hint, flash, end,
    begin, city, stage, arrows, splash, tell, openDefi, track: (stat, v) => progress.track(stat, v), progress,
    get dress() { return progress.dress; }, get best() { return progress.best; }, setFaces() {}, hurt() {}, setBest() {}, // no longer needed; kept so older callers do not break
    setMultiplayer(ok) { multi = ok; paint(); }, get muted() { return muted; }, get current() { return cur; }, get code() { return L.code; },
  };
}
