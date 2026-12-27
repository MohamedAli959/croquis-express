// Analyse la page affichée. Ne clique sur rien et ne remplit rien.
(() => {
  const TIME = /^\d{1,2}\s?[:h]\s?\d{2}(?!\d).{0,30}$/i;
  const DATE = /\b(lun|mar|mer|jeu|ven|sam|dim|mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s+\d{1,2}\b[^:]{0,20}?(?=\s*\d{1,2}[:h]|$)|\b\d{1,2}\s+(jan|fev|feb|mar|avr|apr|mai|may|jui|jun|jul|aou|aug|sep|oct|nov|dec)[a-z]*/i;
  const OFF = /(^|[-_\s])(disabled|unavailable|full|booked)([-_\s]|$)/i;
  const NONE = [
    /\b(aucun|plus de|pas de|pas encore de) (creneaux?|rendez-vous|rdv|disponibilites?)[^.!?\n]{0,60}\b(disponibles?|moment|actuellement|date|mois)\b/,
    /\baucune? (creneau|disponibilite|date disponible)/,
    /\bn['’ ]?(y )?a (actuellement |pour le moment )?(aucun|pas de|plus de) (creneaux?|rendez-vous|rdv)\b/,
    /\bno (available )?(appointment )?(slots?|appointments?)( are| is)?( currently)?( available)?\b/,
    /\b(don['’]t|do not) (currently )?have any (available )?(appointments?|slots?)/,
  ];
  const CHALLENGE = /verify(ing)? (that )?you are (a )?human|checking your browser|verifi(ez|cation|er) que vous etes (un )?humain|access denied|acces refuse|too many requests|you have been blocked|error 1015/;

  const plain = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ \t\u00a0]+/g, ' ').trim();
  const visible = (el) => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });

  function dateFor(el) {
    for (let p = el.parentElement, i = 0; p && p !== document.body && i < 5; p = p.parentElement, i++) {
      const m = plain(p.innerText).replace(/\s+/g, ' ').match(DATE);
      if (m) return m[0].trim();
    }
    return '';
  }

  function findSlots() {
    const found = new Set();
    for (const el of document.querySelectorAll('button,a,label,li,div,span,p,td,[role]')) {
      const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (text.length > 40 || !TIME.test(text)) continue;
      const control = el.closest('button,a[href],[role=button],[role=option],[role=radio],label') || el;
      // Un horaire simplement écrit (heures d'ouverture) n'est pas un créneau : il doit être cliquable.
      if (control === el && !el.matches('button,a[href],[role=button],[role=option],[role=radio],label')
        && getComputedStyle(el).cursor !== 'pointer') continue;
      const input = control.querySelector('input') || control.control;
      if (control.closest('[disabled],[aria-disabled=true]') || input?.disabled || OFF.test(control.getAttribute('class') || '')
        || getComputedStyle(control).pointerEvents === 'none' || !visible(control)) continue;
      found.add(`${dateFor(control)} ${text}`.trim());
    }
    return [...found];
  }

  globalThis.visaAnalyse = () => {
    const slots = findSlots();
    if (slots.length) return { state: 'available', slots, evidence: '' };
    const text = plain(document.body?.innerText).toLowerCase();
    const title = plain(document.title).toLowerCase();
    if (/^(just a moment|un instant)/.test(title) || (text.length < 3000 && CHALLENGE.test(text))) {
      return { state: 'challenge', slots, evidence: '' };
    }
    if ([...document.querySelectorAll('input[type=password]')].some(visible)) return { state: 'login', slots, evidence: '' };
    for (const re of NONE) {
      const m = text.match(re);
      if (m) return { state: 'none', slots, evidence: m[0].slice(0, 120) };
    }
    return { state: 'unknown', slots, evidence: '' };
  };
})();
