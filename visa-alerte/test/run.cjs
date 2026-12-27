// Teste la vraie extension dans Chromium contre un faux TLScontact et un faux ntfy locaux.
// Lancer : node visa-alerte/test/run.cjs (playwright et openssl requis)
const { chromium } = require('playwright');
const https = require('https'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const { execFileSync } = require('child_process');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'visa-'));
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', `${dir}/k`, '-out', `${dir}/c`, '-days', '2', '-subj', '/CN=test'], { stdio: 'ignore' });

const NONE = '<p>Horaires du centre : 08:00 - 16:00</p><p>Il n’y a actuellement aucun créneau disponible.</p>';
const slot = (h, a = '') => `<button ${a}>${h}</button>`;
const PAGES = {
  none: NONE,
  late: '<div id=a>Chargement</div><script>setTimeout(()=>a.innerHTML="<p>We currently don\'t have any appointment slots available</p>",3000)</script>',
  disabled: `<h3>Lundi 12 janvier</h3>${slot('08:30', 'disabled')}${slot('09:00', 'class="slot is-disabled"')}<p>Aucun créneau disponible</p>`,
  slots: `<section><h3>Lundi 12 janvier</h3>${slot('08:30')}${slot('09:00', 'disabled')}</section><section><h3>Mardi 13 janvier</h3>${slot('08:30')}</section>`,
  login: '<form><input type=password></form>',
  challenge: '<title>Just a moment...</title><p>Verify you are human</p>',
  unknown: '<p>Bienvenue</p>',
};
let page = 'none', hits = 0; const pushes = [];
const server = https.createServer({ key: fs.readFileSync(`${dir}/k`), cert: fs.readFileSync(`${dir}/c`) }, (q, r) => {
  if (q.headers.host.startsWith('ntfy')) {
    let b = ''; q.on('data', (d) => (b += d)); q.on('end', () => { pushes.push(JSON.parse(b)); r.end('{}'); }); return;
  }
  if (q.url.startsWith('/rdv')) hits++;
  r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(q.url.startsWith('/autre') ? '<p>Autre</p>' : PAGES[page]);
});

(async () => {
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const ext = path.resolve(__dirname, '..');
  const ctx = await chromium.launchPersistentContext(`${dir}/p`, {
    channel: 'chromium', headless: true, ignoreHTTPSErrors: true,
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`, '--no-proxy-server', '--ignore-certificate-errors', `--host-resolver-rules=MAP * 127.0.0.1:${server.address().port}`],
  });
  const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker');
  const id = new URL(sw.url()).host;
  const URL_RDV = 'https://visas-fr.tlscontact.com/rdv/123456?month=01-2027';
  const tls = await ctx.newPage(); await tls.goto(URL_RDV);
  const pop = await ctx.newPage(); await pop.goto(`chrome-extension://${id}/popup.html`);
  const watch = () => sw.evaluate(async () => (await chrome.storage.local.get('watch')).watch);
  const until = async (state, ms = 40000) => {
    const end = Date.now() + ms; let w;
    while (Date.now() < end) { w = await watch(); if (w && w.state === state && !w.pending) return w; await new Promise((k) => setTimeout(k, 200)); }
    throw new Error(`attendu ${state}, obtenu ${JSON.stringify(w)}`);
  };
  const check = () => sw.evaluate(() => serial(check));
  const settle = () => sw.evaluate(() => serial(() => {}));
  const goto = async (p) => { page = p; await check(); };
  const ok = (m) => console.log('ok -', m);

  const tabId = await pop.evaluate(async (u) => (await chrome.tabs.query({})).find((t) => t.url === u).id, URL_RDV);
  await pop.evaluate((m) => chrome.runtime.sendMessage(m), { type: 'start', tabId, url: URL_RDV });
  await until('none'); await settle(); assert.equal(pushes.length, 0); ok('aucun créneau : pas d’alerte, horaires du centre ignorés');
  assert.equal((await sw.evaluate(() => chrome.alarms.get('verification'))).periodInMinutes, 5); ok('vérification programmée toutes les 5 min');

  await goto('late'); await until('none'); ok('page qui se charge lentement');
  await goto('disabled'); await until('none'); await settle(); assert.equal(pushes.length, 0); ok('créneaux grisés ignorés');

  await goto('slots'); let w = await until('available'); await settle();
  assert.deepEqual(w.slots.length, 2); assert.equal(pushes.length, 1); assert.equal(pushes[0].priority, 5);
  assert.match(pushes[0].message, /12 janvier 08:30.*13 janvier 08:30/);
  assert(!JSON.stringify(pushes[0]).includes('123456')); ok('alerte : ' + pushes[0].message);
  const h = hits; await check(); assert.equal(hits, h); ok('page non rechargée pendant la réservation');
  const age = () => sw.evaluate(() => serial(async () => { const { watch } = await load(); watch.foundAt = 0; await saveWatch(watch); }));
  await age(); await check(); await until('available'); await settle(); assert.equal(pushes.length, 1); ok('mêmes créneaux : pas de doublon');

  await age(); await goto('login'); await until('login'); await settle(); assert.equal(pushes.length, 2);
  const h2 = hits; await check(); assert.equal(hits, h2); ok('session expirée : une alerte, puis pause');
  await tls.goto('https://visas-fr.tlscontact.com/autre'); await new Promise((k) => setTimeout(k, 3000)); assert.equal((await watch()).state, 'login');
  page = 'none'; await tls.goto(URL_RDV); await until('none'); ok('reprise après reconnexion');

  await goto('challenge'); await until('challenge'); await settle(); assert.equal(pushes.length, 3); ok('captcha : alerte et pause');
  page = 'none'; await tls.goto(URL_RDV); await until('none');
  await goto('unknown'); await until('unknown'); await settle(); assert.equal(pushes.length, 4); ok('page inconnue : jamais silencieuse');

  await pop.bringToFront(); await pop.setViewportSize({ width: 352, height: 520 });
  if (process.env.SHOT) await pop.screenshot({ path: process.env.SHOT });
  assert.equal(await pop.evaluate(() => chrome.runtime.sendMessage({ type: 'test' })), ''); assert.equal(pushes.length, 5); ok('bouton test (son compris)');
  await tls.close(); await new Promise((k) => setTimeout(k, 500)); await settle(); assert.equal(await watch(), null); assert.equal(pushes.length, 6); ok('onglet fermé : prévenu');
  await ctx.close(); server.close(); console.log('Tout passe.');
})().catch((e) => { console.error(e); process.exit(1); });
