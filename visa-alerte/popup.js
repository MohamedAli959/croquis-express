const $ = (id) => document.getElementById(id);
const send = (type, extra) => chrome.runtime.sendMessage({ type, ...extra });
const LABELS = {
  starting: ['Première vérification…', 'Laisse l’onglet ouvert.'],
  none: ['Surveillance active', 'Aucun créneau pour l’instant.'],
  available: ['Créneau disponible !', ''],
  login: ['En pause : reconnecte-toi', 'Puis reviens sur la page des créneaux.'],
  challenge: ['En pause : vérification demandée', 'Fais-la dans l’onglet surveillé, puis reviens sur la page des créneaux.'],
  away: ['En pause', 'Reviens sur la page des créneaux dans l’onglet surveillé.'],
  unknown: ['Page non reconnue', 'Je ne vois ni créneau ni message « aucun créneau ». Es-tu sur la bonne page ?'],
  unreachable: ['Page injoignable', 'Nouvel essai à la prochaine vérification.'],
};

async function render() {
  const { watch, interval = 5, pushError } = await chrome.storage.local.get(['watch', 'interval', 'pushError']);
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  // Sans la permission « tabs », l'adresse n'est visible que sur les sites autorisés.
  const onTls = /^https:\/\/([\w-]+\.)*tlscontact\.com\//.test(tab?.url || '');
  const [title, detail] = watch ? LABELS[watch.state]
    : ['Surveillance arrêtée', onTls ? 'Affiche la page où apparaissent les créneaux, puis démarre.' : 'Ouvre d’abord ta page de créneaux TLScontact.'];
  $('status').textContent = title;
  $('detail').textContent = watch?.slots.length ? watch.slots.slice(0, 8).join(', ') : detail;
  $('last').textContent = watch?.checkedAt
    ? `Dernière vérification : ${new Date(watch.checkedAt).toLocaleTimeString('fr-FR')}${watch.evidence ? ` — lu sur la page : « ${watch.evidence} »` : ''}` : '';
  $('main').textContent = watch ? 'Arrêter' : 'Surveiller cette page';
  $('main').disabled = !watch && !onTls;
  $('main').onclick = () => (watch ? send('stop') : send('start', { tabId: tab.id, url: tab.url }));
  $('interval').value = String(interval);
  $('error').textContent = pushError ? `Alerte téléphone : ${pushError}` : '';
}

$('interval').onchange = (e) => send('interval', { value: e.target.value });
$('copy').onclick = async () => { await navigator.clipboard.writeText($('topic').textContent); $('copy').textContent = 'Copié'; };
$('test').onclick = async () => { const err = await send('test'); if (!err) $('error').textContent = 'Test envoyé.'; };
chrome.storage.onChanged.addListener(render);
send('topic').then((t) => { $('topic').textContent = t; });
render();
