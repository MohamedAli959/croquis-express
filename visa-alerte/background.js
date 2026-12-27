const ALARM = 'verification';
const AVAILABLE_HOLD = 15 * 60e3; // ne pas recharger la page pendant que tu réserves
const DEFAULTS = { interval: 5, topic: '', watch: null, pushError: '' };
const PAUSED = ['login', 'challenge', 'away'];

const MESSAGES = {
  login: ['Reconnecte-toi à TLScontact', 'Ta session a expiré. Reconnecte-toi puis reviens sur la page des créneaux : la surveillance reprendra.'],
  challenge: ['TLScontact demande une vérification', 'La surveillance est en pause. Fais la vérification dans l’onglet surveillé puis reviens sur la page des créneaux.'],
  away: ['Surveillance en pause', 'L’onglet n’est plus sur la page des créneaux. Reviens dessus pour reprendre.'],
  unknown: ['Page TLS non reconnue', 'Je ne sais pas dire s’il y a des créneaux. Va vérifier toi-même.'],
  unreachable: ['Page TLS injoignable', 'La page n’a pas répondu. Nouvel essai à la prochaine vérification.'],
};

// Les événements sont traités un par un pour ne pas écraser l'état enregistré.
let queue = Promise.resolve();
const serial = (fn) => (queue = queue.then(fn, fn));

const load = () => chrome.storage.local.get(DEFAULTS);
const saveWatch = (watch) => chrome.storage.local.set({ watch });

async function getTopic() {
  let { topic } = await load();
  if (!topic) {
    topic = 'visa-' + crypto.randomUUID().replaceAll('-', '');
    await chrome.storage.local.set({ topic });
  }
  return topic;
}

async function push(title, message, urgent, click) {
  const body = JSON.stringify({
    topic: await getTopic(), title, message, priority: urgent ? 5 : 3,
    tags: [urgent ? 'rotating_light' : 'warning'], ...(click && { click }),
  });
  let error = '';
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch('https://ntfy.sh/', { method: 'POST', body, signal: AbortSignal.timeout(10000) });
      error = r.ok ? '' : `ntfy a répondu ${r.status}`;
    } catch (e) { error = `envoi impossible (${e.message})`; }
    if (!error) break;
  }
  await chrome.storage.local.set({ pushError: error });
  return error;
}

async function beep() {
  if (!(await chrome.offscreen.hasDocument())) {
    await chrome.offscreen.createDocument({ url: 'sound.html', reasons: ['AUDIO_PLAYBACK'], justification: 'Sonnerie quand un créneau apparaît' });
  } else await chrome.runtime.sendMessage({ type: 'beep' }).catch(() => {});
}

async function notify(title, message, urgent = false, click = '') {
  // Chaque canal est indépendant : l'échec de l'un ne bloque pas les autres.
  const [, , pushed] = await Promise.allSettled([
    chrome.notifications.create({ type: 'basic', iconUrl: 'icon.png', title, message, priority: 2, requireInteraction: urgent }),
    urgent ? beep() : null,
    push(title, message, urgent, click),
  ]);
  return pushed.status === 'fulfilled' ? pushed.value : String(pushed.reason);
}

const badge = (state) => chrome.action.setBadgeText({ text: { available: 'RDV', none: 'ON' }[state] ?? (state ? '!' : '') });
const samePage = (a, b) => { const x = new URL(a), y = new URL(b); return x.origin + x.pathname === y.origin + y.pathname; };

async function setAlarm(minutes) {
  await chrome.alarms.clear(ALARM);
  if (minutes) await chrome.alarms.create(ALARM, { periodInMinutes: minutes });
}

async function stop(reason) {
  await setAlarm(0);
  await saveWatch(null);
  await badge('');
  if (reason) await notify('Surveillance arrêtée', reason);
}

async function apply(watch, state, slots = [], evidence = '') {
  const before = watch.state;
  Object.assign(watch, { state, slots, evidence });
  if (state === 'available') {
    const fresh = slots.filter((s) => !watch.alerted.includes(s));
    watch.alerted = slots;
    if (fresh.length) watch.foundAt = Date.now();
    await saveWatch(watch);
    await badge(state);
    // Le lien envoyé ne contient que le site : l'adresse complète porte ton numéro de dossier.
    if (fresh.length) await notify('🚨 Créneau visa disponible !', `${fresh.slice(0, 5).join(', ')}${fresh.length > 5 ? '…' : ''} — réserve vite.`, true, new URL(watch.url).origin);
    return;
  }
  if (state === 'none') watch.alerted = [];
  await saveWatch(watch);
  await badge(state);
  if (state !== before && MESSAGES[state]) await notify(...MESSAGES[state]);
}

async function onReport(msg, tabId) {
  const { watch } = await load();
  if (!watch || watch.tabId !== tabId) return;
  watch.pending = false;
  watch.checkedAt = Date.now();
  const elsewhere = !samePage(msg.url, watch.url) && !['login', 'challenge'].includes(msg.state);
  // Pendant la reconnexion ou la réservation, tu passes par d'autres pages : inutile de t'alerter.
  if (elsewhere && [...PAUSED, 'available'].includes(watch.state)) return saveWatch(watch);
  await apply(watch, elsewhere ? 'away' : msg.state, elsewhere ? [] : msg.slots, msg.evidence);
}

async function check() {
  const { watch } = await load();
  if (!watch) return;
  const tab = await chrome.tabs.get(watch.tabId).catch(() => null);
  if (!tab) return stop('L’onglet surveillé a été fermé.');
  if (PAUSED.includes(watch.state)) return;
  if (watch.state === 'available') {
    const focused = tab.active && (await chrome.windows.get(tab.windowId)).focused;
    if (focused || Date.now() - watch.foundAt < AVAILABLE_HOLD) return;
  }
  if (watch.pending) await apply(watch, 'unreachable');
  watch.pending = true;
  await saveWatch(watch);
  await chrome.tabs.update(watch.tabId, { url: watch.url });
}

async function start({ tabId, url }) {
  const { interval } = await load();
  await getTopic();
  await saveWatch({ tabId, url, state: 'starting', slots: [], alerted: [], evidence: '', checkedAt: 0, foundAt: 0, pending: true });
  await chrome.tabs.update(tabId, { autoDiscardable: false });
  await badge('starting');
  await setAlarm(interval);
  await chrome.tabs.reload(tabId);
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg.type === 'report') { serial(() => onReport(msg, sender.tab?.id)); return; }
  if (sender.tab && !sender.url?.startsWith(chrome.runtime.getURL(''))) return;
  const actions = {
    start: () => start(msg),
    stop: () => stop(),
    topic: getTopic,
    test: () => notify('Test Visa Alerte', 'Si tu lis ceci sur ton téléphone, les alertes fonctionnent ✅', true),
    interval: async () => {
      const interval = Math.max(5, Number(msg.value) || 5);
      await chrome.storage.local.set({ interval });
      if ((await load()).watch) await setAlarm(interval);
    },
  };
  if (!actions[msg.type]) return;
  serial(actions[msg.type]).then((r) => reply(r ?? ''), (e) => reply(String(e)));
  return true;
});

chrome.alarms.onAlarm.addListener((a) => { if (a.name === ALARM) serial(check); });
chrome.tabs.onRemoved.addListener((id) => serial(async () => {
  if ((await load()).watch?.tabId === id) await stop('L’onglet surveillé a été fermé.');
}));
chrome.runtime.onStartup.addListener(() => serial(async () => {
  if ((await load()).watch) await stop('Chrome a redémarré : rouvre la page des créneaux et relance la surveillance.');
}));
chrome.notifications.onClicked.addListener(async () => {
  const { watch } = await load();
  if (!watch) return;
  const tab = await chrome.tabs.update(watch.tabId, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
});
