// La page se remplit après son chargement : on l'observe 30 s et on transmet chaque changement d'état.
(() => {
  let last = '', previous = '', ticks = 0;
  const send = (r) => {
    last = JSON.stringify(r);
    chrome.runtime.sendMessage({ type: 'report', url: location.href, ...r }).catch(() => {});
  };
  const timer = setInterval(() => {
    const r = visaAnalyse();
    const key = JSON.stringify(r);
    const end = ++ticks >= 30;
    // Un état doit tenir 2 s de suite ; « inconnu » n'est transmis qu'à la fin.
    if (key === previous && key !== last && (r.state !== 'unknown' || end)) send(r);
    else if (end && !last) send(r);
    previous = key;
    if (end) clearInterval(timer);
  }, 1000);
})();
