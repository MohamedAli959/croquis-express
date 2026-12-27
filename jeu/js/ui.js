// All the DOM of the game. No three.js, no rules, no network: main.js feeds it state and receives handlers.
import { NAME, t, has, lang, setLang, ordinal } from './text.js';
import { progress, PRICES, defiHash } from './progress.js';
import { COLORS, cityAt, CITY } from './course.js';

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
  let cur = 'loading', under = 'menu', muted = false, multi = true, L = { phase: 'door' }, E = null, lastFocus = null, rival = null, defi = null, faces = [], look = null, seed = 0;

  /* ---------- diffed writes: the DOM is touched only when a value changes ---------- */
  const memo = new Map();
  const set = (key, v, fn) => { if (memo.get(key) !== v) { memo.set(key, v); fn(v); } };
  const text = (id, v) => set('t:' + id, v, () => { $(id).textContent = v; });
  const hide = (id, v) => set('h:' + id, !!v, () => { $(id).hidden = !!v; });

  const say = (name, n) => call('onSound', name, n);
  const chip = (c) => { const i = el('i', 'dot'); i.style.background = colors[c % colors.length] || '#fff'; return i; };
  const face = (n, { c, p }) => { n.style.setProperty('--c', colors[c] || '#fff'); const src = faces[p]; if (src) { const m = el('img'); m.src = src; m.alt = ''; n.replaceChildren(m); } else n.replaceChildren(icon('person')); return n; };
  const num = (n) => Math.round(n || 0).toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-GB');
  const replay = (n, cls = 'show') => { n.classList.remove(cls); void n.offsetWidth; n.classList.add(cls); };

  /* ---------- language, sound ---------- */
  function paint() {
    document.documentElement.lang = lang; document.title = NAME; all('h1').forEach((h) => (h.textContent = NAME));
    all('[data-t]').forEach((n) => (n.textContent = t(n.dataset.t))); all('[data-l]').forEach((n) => n.setAttribute('aria-label', t(n.dataset.l)));
    $('lang').textContent = t('lang.to'); $('lang').setAttribute('aria-label', t('lang.label'));
    meta();
    traps.forEach((b, i) => (b.children[2].textContent = t('trap.' + TRAPS[i]))); lanes.forEach((b, i) => b.setAttribute('aria-label', t('sab.lane', { n: i + 1 })));
    memo.clear(); sound(); lobby(); if (E) end(E); if (cur === 'wardrobe') picker($('look')); if (defi) showDefi();
  }
  /* everything that shows coins, records, missions and the chosen look */
  function meta() {
    all('.bank').forEach((b) => { one('b', b).textContent = num(progress.coins); b.setAttribute('aria-label', t('menu.bank', { n: progress.coins })); }); const d = progress.day;
    $('soloSub').textContent = progress.best ? t('menu.solo.best', { n: num(progress.best) }) : t('menu.solo.sub'); $('daySub').textContent = d.best ? t('menu.day.best', { n: num(d.best) }) : t('menu.day.sub');
    $('friendsSub').textContent = t(multi ? 'menu.friends.sub' : 'menu.nomulti'); $('friends').disabled = !multi; face(one('.face', $('lookBtn')), progress.dress); missions($('mis'), progress.missions);
  }
  const missions = (box, list) => box.replaceChildren(...list.map((m) => { const ring = el('span', 'ring', m.done ? icon('check') : null); ring.style.setProperty('--p', (m.n / m.goal) * 100 + '%'); const coin = icon('coin', 'coin'); return el('li', m.done ? 'ok' : '', ring, el('span', '', t('mission.' + m.id) + ' ', m.goal > 1 && !m.done ? el('small', '', `${num(m.n)}/${num(m.goal)}`) : null), el('span', 'n', '+' + m.pay, coin)); }));

  const sound = () => all('.mute').forEach((b) => { b.setAttribute('aria-pressed', muted); b.setAttribute('aria-label', t(muted ? 'mute.off' : 'mute.on')); });

  /* ---------- screens ---------- */
  function screen(name, opts = {}) {
    const paused = name === 'pause'; $('pause').hidden = !paused; $('help').hidden = $('sign').hidden = true;
    if (paused) { $('pauseT').textContent = t(opts.multi ? 'pause.multi' : 'pause.title'); $('pauseSub').hidden = !opts.multi; lastFocus = document.activeElement; $('resume').focus({ preventScroll: true }); cur = name; return; }
    if (cur === 'pause') lastFocus?.focus?.({ preventScroll: true });
    if (name !== cur && under !== name) { document.activeElement?.blur?.(); if (name === 'play' || name === 'sab') fresh(); }
    if (cur === 'wardrobe' && name !== 'wardrobe') { look = null; call('onDress', progress.dress, { preview: false }); call('onWardrobe', false); }
    if (name === 'menu') { progress.cancelRun(); rival = null; E = null; meta(); } if (name === 'wardrobe') { look = progress.dress; picker($('look')); call('onWardrobe', true); }
    cur = under = name; document.body.dataset.screen = name;
  }
  // Call it when a race starts. kind: 'solo' | 'daily' | 'defi' | 'race'; seed: of the course; rival: {name, m} mark to beat
  function begin({ kind = 'solo', role = 'runner', seed: sd = 0, rival: rv = null } = {}) { E = null; seed = sd; rival = rv; progress.startRun({ kind, role }); fresh(); screen(role === 'saboteur' ? 'sab' : 'play'); }
  // a new race starts: forget everything the previous one left on screen
  function fresh() {
    memo.clear(); lives = null; $('feed').replaceChildren(); $('sabFeed').replaceChildren(); clearTimeout(hintT); clearTimeout(splashT); $('splash').classList.remove('on'); hintK = ''; wasZip = false; passed = false; dist10 = 0; topCombo = 1; ['warn', 'watch', 'hint', 'net', 'fx', 'jam', 'rival', 'combo'].forEach((i) => ($(i).hidden = true));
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
    $('players').replaceChildren(...p.map((q, i) => { const mine = i === L.me, b = mine ? el('button', 'link', t('look.change')) : null; if (b) { b.onclick = () => { $('mini').hidden = !$('mini').hidden; b.setAttribute('aria-expanded', !$('mini').hidden); }; b.setAttribute('aria-expanded', !$('mini').hidden); } return el('li', '', face(el('span', 'face'), { c: q.c, p: q.p || 0 }), el('span', 'nm', q.name), sab === i ? el('em', 'tag', t('lobby.sab')) : null, el('em', '', [q.host ?? i === 0 ? t('lobby.host') : '', mine ? t('lobby.you') : ''].filter(Boolean).join(', ')), b); }));
    if (!p.length) return; picker($('mini')); $('cfg').hidden = $('start').hidden = !L.host; $('waitGo').hidden = !!L.host;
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

  /* ---------- look: the same picker in the wardrobe and in the lobby ---------- */
  function picker(root) {
    const inRoom = root.id === 'mini', mine = L.players?.[L.me], now = inRoom ? { c: mine?.c ?? 0, p: mine?.p ?? 0 } : look, taken = new Set(inRoom ? L.players.filter((_, i) => i !== L.me).map((q) => q.c) : []), [people, dots] = [one('.people', root), one('.colors', root)]; if (!now) return;
    if (!people.children.length) {
      for (let p = 0; p < 6; p++) { const b = el('button', '', el('span', 'face'), el('span')); b.setAttribute('role', 'radio'); b.onclick = () => wear({ p }, inRoom); people.append(b); }
      for (let c = 0; c < colors.length; c++) { const b = el('button', DARK.has(c) ? 'dark' : '', el('i')); b.style.setProperty('--c', colors[c]); b.setAttribute('role', 'radio'); b.onclick = () => wear({ c }, inRoom); dots.append(b); }
      for (const g of [people, dots]) g.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const l = all('button', g), i = l.indexOf(document.activeElement); l[(i + d + l.length) % l.length].focus(); });
    }
    [...people.children].forEach((b, p) => { face(b.children[0], { c: now.c, p }); b.children[1].textContent = t('who.' + p); b.setAttribute('aria-checked', p === now.p); });
    [...dots.children].forEach((b, c) => {
      const no = taken.has(c), shut = !progress.isOpen(c), name = t('color.' + c); b.classList.toggle('no', no); b.disabled = no || (inRoom && shut); b.setAttribute('aria-checked', c === now.c); b.setAttribute('aria-label', no ? t('look.taken', { name }) : shut ? t('look.locked', { name, n: PRICES[c] }) : name);
      b.children[0].replaceChildren(...(shut ? [icon('lock')] : c === now.c ? [icon('check')] : [])); b.children[1]?.remove(); if (shut) b.append(el('span', 'price', String(PRICES[c])));
    });
    if (!inRoom) { const shut = !progress.isOpen(now.c), miss = PRICES[now.c] - progress.coins, b = $('lookOk'); b.disabled = shut && miss > 0; b.textContent = !shut ? t('look.ok') : miss > 0 ? t('look.poor', { n: num(miss) }) : t('look.buy', { n: num(PRICES[now.c]) }); }
  }
  function wear(part, inRoom) {
    say('tap'); if (inRoom) { const m = L.players[L.me], d = { c: m.c, p: m.p || 0, ...part }; progress.setDress(d); call('onDress', d, { preview: false }); return; } // the room answers with a new lobby state
    look = { ...look, ...part }; const open = progress.isOpen(look.c); progress.setDress(open ? look : { p: look.p }); call('onDress', { ...look }, { preview: !open }); picker($('look')); // a locked colour can be tried on, not kept
  }
  const turn = (d) => look && wear({ p: (look.p + d + 6) % 6 });

  const myName = () => { const n = $('name').value.replace(/\s+/g, ' ').trim().slice(0, 12); if (!n) { lobby({ error: 'err.name' }); $('name').focus(); return ''; } store.set('name', n); lobby({ error: '' }); return n; };
  function join() { const n = myName(); if (!n) return; const c = $('code').value.trim().toUpperCase(); if (!/^[A-Z]{4}$/.test(c)) { lobby({ error: 'err.code' }); $('code').focus(); return; } call('onJoin', n, c); }
  function openLobby(code) { L = { phase: 'door' }; $('mini').hidden = true; $('name').value ||= store.get('name') || ''; if (code) $('code').value = code; lobby(); screen('lobby'); }

  /* ---------- runner HUD ---------- */
  let lives = null, list = [], watchS = '', hintK = '', wasZip = false, passed = false, dist10 = 0, splashT = 0, topCombo = 1;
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
    const mul = clamp(Math.floor(me.combo || 1), 1, 5); topCombo = Math.max(topCombo, mul); hide('combo', mul < 2 || !me.alive); set('combo', mul, () => { const b = $('combo'); one('b', b).textContent = 'x' + mul; b.setAttribute('aria-label', t('hud.combo', { n: mul })); all('i', b).forEach((x, i) => x.classList.toggle('on', i < mul)); if (mul > (memo.get('mul') || 1)) { replay(b, 'up'); progress.track('combo', mul); say('combo', mul); } memo.set('mul', mul); });
    if (Math.floor(me.s / 10) > dist10) { dist10 = Math.floor(me.s / 10); progress.track('dist', me.s); }
    if (rival) { const left = Math.ceil(rival.m - me.s); hide('rival', false); set('rival', Math.max(0, left) + lang, () => { const [a, b] = $('rival').children; a.textContent = left > 0 ? t('hud.rival', { name: rival.name || t('defi.friend'), n: num(rival.m) }) : t('hud.rival.beat', { name: rival.name || t('defi.friend') }); b.textContent = left > 0 ? t('hud.rival.left', { n: num(left) }) : ''; $('rival').classList.toggle('ok', left <= 0); }); if (left <= 0 && !passed && me.alive) { passed = true; toast('hud.rival.beat', { name: rival.name || t('defi.friend') }, 'mine'); say('checkpoint'); } }
    cable(g, me);
    if (race && rs.length > 1) {
      const pos = order.indexOf(view) + 1; set('pos', pos + '/' + rs.length + lang, () => { const p = $('pos'); p.children[0].textContent = pos; p.children[1].textContent = ordinal(pos); p.children[2].textContent = '/ ' + rs.length; p.setAttribute('aria-label', t('hud.pos', { n: pos, o: ordinal(pos), t: rs.length })); });
      if (list.length !== rs.length || list.some((d, i) => d.r !== rs[i])) { all('i', $('route')).forEach((i) => i.remove()); list = rs.map((r) => { const d = el('i', r === me ? 'me' : ''); d.style.background = colors[r.c % colors.length]; one('#route .in').append(d); return { r, d, x: -1 }; }); width = 0; }
      if (!width) width = one('#route .in').clientWidth;
      // the view's dot is at its true place on the line; gaps to the others are stretched x12 so they can be read
      const at = view.s / g.finish; list.forEach((o) => { const x = o.r.done ? 1 : clamp(at + ((o.r.s - view.s) * 12) / g.finish, 0, 1), px = Math.round(x * width); if (px !== o.x) { o.x = px; o.d.style.transform = `translateX(${px}px)`; } const gone = !o.r.alive && !o.r.done; if (gone !== o.gone) { o.gone = gone; o.d.classList.toggle('gone', gone); } });
    }
    const it = (me.alive && me.item) || 'none', off = !me.alive || me.done; hide('item', off); const pain = me.glue > 0 ? 'glue' : me.paint > 0 ? 'paint' : '', fx = off ? '' : pain || (me.shield > 0 ? 'shield' : ''); hide('fx', !fx); if (fx) set('fx', fx + lang, () => { one('#fx use').setAttribute('href', '#i-' + fx); one('#fx span').textContent = t(pain ? 'hud.' + fx : 'item.shield'); $('fx').classList.toggle('bad', !!pain); });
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
  function warning(g, r) { // nearest trap still ahead that can touch this runner's lane
    let hit = null; if (r.alive && !r.done) for (const k of g.traps || []) { const d = k.s + (k.len || 0) - r.s; if (d < 0 || k.s - r.s > 70 || (k.end != null && g.t > k.end)) continue; if (k.type !== 'smoke' && k.lane !== r.lane) continue; if (!hit || k.s < hit.s) hit = k; }
    hide('warn', !hit); if (!hit) return;
    set('warnT', hit.type + lang, () => { one('#warn .tx span').textContent = t('warn.' + hit.type); one('#warn use').setAttribute('href', '#i-' + hit.type); });
    const born = hit.born ?? hit.arm - ARM, k = clamp((g.t - born) / Math.max(0.1, hit.arm - born), 0, 1); set('warnOn', k >= 1, (v) => $('warn').classList.toggle('on', v)); set('warnK', Math.round((1 - k) * 40), (v) => { one('#warn .tk i').style.transform = `scaleX(${v / 40})`; });
  }
  const splash = (sec = 3, c = 7) => { const n = $('splash'); n.style.setProperty('--c', colors[c] || colors[7]); n.classList.add('on'); clearTimeout(splashT); splashT = setTimeout(() => n.classList.remove('on'), Math.max(0, sec - 0.5) * 1000); };
  // ui.city('port', 2000) at a gate; ui.city('evening' | 'night' | 'morning') when the light changes
  const city = (k, m) => { const n = $('city'); n.children[1].textContent = has('city.' + k) ? t('city.' + k) : k; n.children[2].textContent = m ? t('hud.km', { n: Math.round(m / 1000) }) : ''; replay(n); };
  function flash(kind) { if (kind === 'near') replay($('near')); else if (kind === 'hurt' || kind === 'out') replay($('edge')); }

  /* ---------- messages ---------- */
  const who = (r) => el('span', '', chip(r.c), r.name);
  // toast(['text or key', runner, …]) or toast('feed.hurt', {who: runner, to: runner, n: 5}); kind: '' | 'mine' | 'bad'
  function toast(parts, vars = {}, kind = '') {
    let kids; if (Array.isArray(parts)) { kids = parts.map((x) => (x && typeof x === 'object' ? who(x) : t(x))); if (typeof vars === 'string') kind = vars; }
    else { const mine = vars.who?.me && has(parts + '.me'), hit = !mine && vars.to?.me && has(parts + '.to'); if (mine) kind ||= 'mine'; if (hit) kind = 'bad'; const raw = t(parts + (mine ? '.me' : hit ? '.to' : '')); kids = raw.split(/(\{\w+\})/).map((x) => { const v = vars[x.slice(1, -1)]; return /^\{\w+\}$/.test(x) && v != null ? (typeof v === 'object' ? who(v) : String(v)) : x; }); }
    const box = $(under === 'sab' ? 'sabFeed' : 'feed'), p = el('p', kind, ...kids); box.append(p); while (box.children.length > (under === 'sab' && innerHeight < 760 ? 1 : innerHeight < 560 ? 2 : 3)) box.firstChild.remove(); setTimeout(() => p.remove(), 2800);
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
    text('goal', Number.isFinite(g.finish) ? t('sab.goal', { n: Math.max(0, Math.round((g.finish - lead) / 5) * 5) }) : '');
    const e = Math.floor(clamp(g.energy || 0, 0, 100)); set('en', e, () => { one('#enBar i').style.transform = `scaleX(${e / 100})`; $('enN').textContent = e; $('enBar').setAttribute('aria-valuenow', e); });
    traps.forEach((b, i) => { const type = TRAPS[i], { cost, cd, s } = state(g, type), k = Math.round(clamp(cd / COOL[type], 0, 1) * 30); set('ts' + i, s + cost + lang, () => { b.dataset.s = s; b.children[3].textContent = cost; b.setAttribute('aria-label', t('trap.aria', { trap: t('trap.' + type), n: cost })); }); set('tc' + i, k, () => { b.children[0].style.transform = `scaleY(${k / 30})`; }); });
    hide('jam', !jam); if (jam) set('jamN', Math.ceil(jam), (v) => { one('#jam b').textContent = v + ' s'; });
    if (rows.length !== rs.length || rows.some((o, i) => o.r !== rs[i]) || !$('runners').children.length) { rows = rs.map((r) => { const hp = el('span', 'hp', icon('life'), icon('life'), icon('life')), st = el('em'), li = el('li', '', chip(r.c), el('span', 'nm', r.name), st, hp); return { r, li, hp, st }; }); $('runners').replaceChildren(...rows.map((o) => o.li)); }
    rows.forEach(({ r, li, hp, st }, i) => set('rn' + i, `${r.lives}${r.alive}${r.done}${lang}`, () => { const n = r.alive || r.done ? r.lives : 0; [...hp.children].forEach((s, j) => s.classList.toggle('off', j >= n)); const gone = !r.alive && !r.done; li.classList.toggle('gone', gone); hp.hidden = gone || r.done; st.textContent = gone ? t('sab.out') : r.done ? t('sab.done') : ''; }));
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
  // game.result as is, plus multi and host. Solo distances are metres (the runner's s), not the rules' score. Closes the run in progress.js.
  function end(r) {
    if (E !== r) { r = { ...r }; r.solo = !r.multi && r.kind !== 'race'; const own = (r.ranks || []).find((q) => q.me); r.score = Math.floor(own?.s ?? r.score ?? 0); r.combo ??= topCombo; r.pg = r.pg || progress.endRun({ score: r.score, coins: r.earned ?? r.coins ?? 0, won: !!r.won }) || { earned: 0, bonus: 0, done: [], record: false, best: progress.best, missions: progress.missions, bank: progress.coins }; r.rival = rival; if (r.solo) r.kind = r.pg.kind || r.kind; E = r; }
    const { solo, pg } = r, ranks = [...(r.ranks || []), ...(r.saboteur ? [{ name: r.saboteur.name || t('lobby.cpu'), c: r.saboteur.c, me: r.saboteur.me, saboteur: true }] : [])], runners = ranks.filter((q) => !q.saboteur), home = runners.filter((q) => q.done), me = runners.find((q) => q.me), first = runners[0];
    $('end').classList.toggle('solo', solo); for (const [id, v] of [['score', solo], ['trip', solo], ['ranks', !solo], ['endMis', solo || pg.done.length]]) $(id).hidden = !v; $('rec').hidden = !(solo && pg.record);
    let title, sub = '';
    if (solo) { title = r.kind === 'daily' ? 'end.day' : 'end.solo'; if (r.rival) { const d = r.score - r.rival.m, name = r.rival.name || t('defi.friend'); sub = d > 0 ? t('end.beat', { name, n: num(d) }) : t('end.miss', { name, n: num(1 - d) }); } else if (pg.best > r.score) sub = t('end.solo.sub', { n: num(pg.best) }); }
    else if (r.saboteur) { const won = r.winner === 'saboteur' ? 'saboteur' : 'runners'; title = 'end.' + won; sub = won === 'saboteur' ? t('end.saboteur.sub') : home.length === 1 ? t('end.runners.one', { name: home[0].name }) : t('end.runners.n', { n: home.length }); }
    else { title = (runners.length === 2 ? 'end.duel.' : 'end.race.') + (me && me === first ? 'won' : 'lost'); if (!home.length) sub = t('end.nobody'); else if (me && runners.length > 2) { const n = runners.indexOf(me) + 1; sub = t('end.race.sub', { n, o: ordinal(n), t: runners.length }); } }
    $('endTitle').textContent = t(title, { name: first?.name }); $('endTxt').textContent = sub; $('endTxt').hidden = !sub; one('#score span').textContent = num(r.score);
    if (solo) { const here = cityAt(r.score, seed), pct = (m) => clamp(((m - here.n * CITY) / CITY) * 100, 0, 100) + '%', next = cityAt((here.n + 1) * CITY + 1, seed); one('#trip i').style.transform = `scaleX(${here.u / CITY})`; one('#trip .rail b').style.left = pct(r.score); const mark = r.rival ? r.rival.m : pg.best; one('#trip .best').style.left = pct(mark); one('#trip .best').hidden = mark <= r.score || mark > (here.n + 1) * CITY; one('#trip p').textContent = t('end.next', { n: num((here.n + 1) * CITY - r.score), city: t('city.' + next.kind) }); }
    one('#gain b span').textContent = t('end.earned', { n: num(pg.earned + pg.bonus) }); $('cmb').textContent = r.combo > 1 ? t('end.combo', { n: r.combo }) : ''; $('cmb').hidden = !(r.combo > 1); $('bankTxt').textContent = t('end.bank', { n: num(pg.bank) });
    missions($('endMis'), solo ? pg.missions : pg.missions.filter((m) => m.done));
    $('ranks').replaceChildren(...ranks.map((q, i) => el('li', q.me ? 'me' : '', el('span', 'n', q.saboteur ? '' : String(q.rank || i + 1)), chip(q.c), el('span', 'nm', q.name), el('em', q.saboteur ? 'tag' : '', q.saboteur ? t('lobby.sab') : q.done ? t('end.arrived') : num(q.s) + ' m'))));
    const guest = r.multi && !r.host; $('again').hidden = guest; $('again').textContent = t(r.multi ? 'end.rematch' : 'end.again'); $('waitHost').hidden = !guest; $('chal').hidden = !solo || r.score < 1; $('home').textContent = t(r.multi ? 'end.leave' : 'end.menu'); $('home').classList.toggle('w', !solo);
  }
  function challenge() { const name = store.get('name'); if (!name) { $('sign').hidden = false; $('signName').focus(); return; } const d = { seed, m: E.score, name }; call('onChallenge', { ...d, url: location.origin + location.pathname + defiHash(d), text: t('defi.share', { n: num(d.m), game: NAME }) }); }
  function showDefi() { $('defiT').textContent = defi.name ? t('defi.title', { name: defi.name }) : t('defi.anon'); $('defiN').textContent = t('defi.goal', { n: num(defi.m) }); $('defi').hidden = false; }
  const openDefi = (d) => { defi = d; showDefi(); $('defiGo').focus({ preventScroll: true }); }; // {seed, m, name} from readDefi(location.hash)

  /* ---------- buttons, keys ---------- */
  const on = (id, fn) => { $(id).onclick = fn; };
  for (const id of ['solo', 'day', 'friends', 'lookBtn', 'helpBtn', 'again', 'home', 'start', 'create', 'lookOk']) $(id).addEventListener('click', () => say('tap'));
  on('solo', () => call('onSolo')); on('day', () => call('onDaily', { seed: progress.day.seed, key: progress.day.key })); on('lookBtn', () => screen('wardrobe')); on('lookBack', () => screen('menu')); on('prev', () => turn(-1)); on('next', () => turn(1));
  on('lookOk', () => { if (!progress.isOpen(look.c)) { if (!progress.unlock(look.c)) return; progress.setDress(look); call('onDress', { ...look }, { preview: false }); say('unlock'); meta(); picker($('look')); return; } screen('menu'); });
  { let x0 = null; const pad = $('pad'); pad.addEventListener('pointerdown', (e) => { x0 = e.target.closest('button') ? null : e.clientX; }); pad.addEventListener('pointerup', (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 34) turn(e.clientX < x0 ? 1 : -1); x0 = null; }); pad.addEventListener('pointercancel', () => { x0 = null; }); }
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
    begin, city, splash, tell, openDefi, track: (stat, v) => progress.track(stat, v), hurt: () => progress.hurt(), progress,
    get dress() { return progress.dress; }, setFaces(list) { faces = list; meta(); lobby(); if (look) picker($('look')); }, // six small pictures (data or file urls), index = person
    setBest(n) { progress.setBest(n); meta(); }, get best() { return progress.best; },
    setMultiplayer(ok) { multi = ok; paint(); }, get muted() { return muted; }, get current() { return cur; }, get code() { return L.code; },
  };
}
