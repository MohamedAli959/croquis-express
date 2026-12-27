// Every string of the game, French and English. Keys are shared by ui.js, main.js and net.js.
export const NAME = 'Dernier Debout';

const FR = {
  // loading
  'load.title': 'Préparation du train', 'load.fail': 'Le jeu n’a pas pu se charger.', 'load.retry': 'Réessayer',
  // menu
  'menu.lead': 'Cours sur les toits jusqu’à la gare. Le saboteur fera tout pour t’arrêter.',
  'menu.solo': 'Jouer seul', 'menu.solo.sub': 'Le plus loin possible',
  'menu.friends': 'Jouer avec mes potes', 'menu.friends.sub': '2 à 6 joueurs, un saboteur',
  'menu.help': 'Comment jouer', 'menu.help.sub': 'Gestes et pièges',
  'menu.best': 'Record {n} m', 'menu.nobest': 'Pas encore de record', 'menu.nomulti': 'Pas disponible dans ce navigateur',
  'lang.to': 'EN', 'lang.label': 'Switch to English', 'mute.on': 'Couper le son', 'mute.off': 'Remettre le son', back: 'Retour', close: 'Fermer',
  // help
  'help.title': 'Comment jouer', 'help.side': 'Changer de voie', 'help.side.sub': 'Glisse à gauche ou à droite', 'help.up': 'Sauter', 'help.up.sub': 'Glisse vers le haut',
  'help.down': 'Glisser au sol', 'help.down.sub': 'Glisse vers le bas', 'help.tap': 'Utiliser ton objet', 'help.tap.sub': 'Touche l’écran ou le bouton',
  'help.keys': 'Au clavier : flèches pour bouger, espace pour l’objet.',
  'help.r1': 'Tu as 3 vies. Un obstacle ou un trou entre deux wagons en coûte une.', 'help.r2': 'Aux passages à niveau, une voiture t’élimine d’un coup.',
  'help.r3': 'À plusieurs, un joueur sabote : il pose des pièges et gagne si personne n’atteint la gare.', 'help.r4': 'Le brouilleur bloque ses commandes pendant 5 secondes.',
  // lobby
  'lobby.title': 'Jouer avec mes potes', 'lobby.name': 'Ton prénom', 'lobby.create': 'Créer une partie', 'lobby.or': 'Tu as reçu un code ?', 'lobby.code': 'Code à 4 lettres', 'lobby.join': 'Rejoindre',
  'lobby.creating': 'Création de la partie…', 'lobby.joining': 'Connexion à la partie…', 'lobby.room': 'Code de la partie', 'lobby.invite': 'Inviter', 'lobby.players': 'Joueurs', 'lobby.host': 'hôte', 'lobby.you': 'toi',
  'lobby.who': 'Qui sabote ?', 'lobby.random': 'Au hasard', 'lobby.cpu': 'L’ordinateur', 'lobby.sab': 'saboteur', 'lobby.bots': 'Compléter avec des coureurs du jeu', 'lobby.start': 'Lancer la course',
  'lobby.need': 'Il faut au moins un coureur. Invite un pote ou ajoute des coureurs du jeu.', 'lobby.wait': 'L’hôte va lancer la course…', 'lobby.leave': 'Quitter',
  'lobby.free': 'Place libre', 'lobby.copied': 'Lien copié. Envoie-le à tes potes.', 'lobby.share': 'Viens jouer à {game} ! Code : {code}',
  'sab.is.random': 'Saboteur tiré au hasard', 'sab.is.cpu': 'L’ordinateur sabote', 'sab.is.you': 'Tu es le saboteur', 'sab.is': '{name} sabote',
  // errors
  'err.name': 'Mets d’abord ton prénom.', 'err.code': 'Le code fait 4 lettres.', 'err.offline': 'Pas de connexion internet.', 'err.server': 'Le serveur ne répond pas. Réessaie.', 'err.notfound': 'Aucune partie avec ce code.',
  'err.started': 'La course a déjà commencé. Attends la prochaine.', 'err.full': 'La partie est complète.', 'err.expired': 'La partie a expiré. Crée-en une autre.', 'err.nohost': 'L’hôte ne répond pas. Il doit garder le jeu ouvert.',
  'err.connect': 'Connexion impossible entre vos téléphones. Essayez sur le même Wi-Fi.', 'err.lost': 'Connexion perdue avec l’hôte.', 'err.create': 'Impossible de créer la partie, réessaie.', 'err.door': 'Trop de monde à la porte, réessaie.', 'err.many': 'Trop d’essais. Réessaie un peu plus tard.', 'err.unsupported': 'Le jeu à plusieurs ne marche pas dans ce navigateur.',
  // hud
  'hud.tostation': 'avant la gare', 'hud.run': 'parcourus', 'hud.lives': '{n} vies sur 3', 'hud.coins': '{n} pièces', 'hud.pause': 'Pause', 'hud.pos': '{n}{o} sur {t}', 'hud.noitem': 'Aucun objet', 'hud.use': 'Utiliser : {item}', 'hud.near': 'Frôlé !',
  'hud.watch': 'Tu regardes {name}', 'hud.out': 'Tu es éliminé', 'hud.slow': 'Connexion lente…', 'hud.hint': 'Glisse le doigt pour esquiver', 'hud.shield': 'Bouclier actif',
  'item.shield': 'Bouclier', 'item.turbo': 'Turbo', 'item.jammer': 'Brouilleur', 'item.flash': 'Flash',
  'warn.barricade': 'Barrage : saute !', 'warn.arc': 'Arc électrique : change de voie !', 'warn.smoke': 'Fumée droit devant', 'warn.oil': 'Huile : évite-la !', 'warn.decouple': 'Wagon dételé : change de voie !',
  // countdown
  'big.go': 'Cours !', 'big.out': 'Éliminé', 'big.arrived': 'En gare !',
  // feed ({who} is the runner; .me when it is you)
  'feed.hurt': '{who} perd une vie', 'feed.hurt.me': 'Tu perds une vie', 'feed.fall': '{who} tombe entre deux wagons', 'feed.fall.me': 'Tu tombes entre deux wagons', 'feed.carhit': '{who} se fait renverser', 'feed.carhit.me': 'Tu t’es fait renverser',
  'feed.out': '{who} est éliminé', 'feed.out.me': 'Tu es éliminé', 'feed.done': '{who} arrive en gare', 'feed.done.me': 'Tu arrives en gare', 'feed.jam': '{who} brouille le saboteur', 'feed.jam.me': 'Saboteur brouillé 5 s',
  'feed.flash': '{who} aveugle {to}', 'feed.block': '{who} encaisse avec son bouclier', 'feed.block.me': 'Ton bouclier a tenu', 'feed.left': '{who} a quitté la partie', 'feed.takeover': 'L’ordinateur devient le saboteur', 'feed.trap': 'Le saboteur pose un piège', 'feed.checkpoint': 'Encore {n} m',
  // saboteur
  'sab.title': 'Tu es le saboteur', 'sab.goal': 'Gare à {n} m', 'sab.how': 'Choisis un piège, puis touche une voie', 'sab.energy': 'Énergie', 'sab.jam': 'Commandes brouillées', 'sab.lane': 'Poser sur la voie {n}', 'sab.no.poor': 'Pas assez d’énergie', 'sab.no.cool': 'Ce piège se recharge', 'sab.no.close': 'Trop près d’un coureur', 'sab.no.blocked': 'Il faut leur laisser un passage', 'sab.no.place': 'Impossible de le poser ici',
  'sab.out': 'éliminé', 'sab.done': 'en gare', 'sab.map': 'Voies devant les coureurs',
  'trap.barricade': 'Barrage', 'trap.arc': 'Arc', 'trap.smoke': 'Fumée', 'trap.oil': 'Huile', 'trap.decouple': 'Dételer', 'trap.aria': '{trap}, coût {n}',
  // pause
  'pause.title': 'Pause', 'pause.multi': 'La course continue', 'pause.multi.sub': 'Les autres courent toujours. Reviens vite !', 'pause.resume': 'Reprendre', 'pause.quit': 'Quitter la partie',
  // results
  'end.solo': 'Fin du trajet', 'end.record': 'Nouveau record', 'end.solo.sub': 'Record : {n} m', 'end.runners': 'Les coureurs gagnent', 'end.runners.one': '{name} a atteint la gare.', 'end.runners.n': '{n} coureurs ont atteint la gare.',
  'end.saboteur': 'Le saboteur gagne', 'end.saboteur.sub': 'Personne n’a atteint la gare.', 'end.won': 'Gagné', 'end.lost': 'Perdu', 'end.dist': 'Distance', 'end.coins': 'Pièces', 'end.traps': 'Pièges réussis', 'end.near': 'Frôlés',
  'end.arrived': 'en gare', 'end.again': 'Rejouer', 'end.rematch': 'Revanche', 'end.wait': 'L’hôte peut relancer une course.', 'end.menu': 'Menu', 'end.leave': 'Quitter', 'end.ranking': 'Classement',
};

const EN = {
  'load.title': 'Getting the train ready', 'load.fail': 'The game could not load.', 'load.retry': 'Try again',
  'menu.lead': 'Run the rooftops to the station. The saboteur will do anything to stop you.',
  'menu.solo': 'Play solo', 'menu.solo.sub': 'As far as you can go', 'menu.friends': 'Play with friends', 'menu.friends.sub': '2 to 6 players, one saboteur',
  'menu.help': 'How to play', 'menu.help.sub': 'Moves and traps', 'menu.best': 'Best {n} m', 'menu.nobest': 'No record yet', 'menu.nomulti': 'Not available in this browser',
  'lang.to': 'FR', 'lang.label': 'Passer en français', 'mute.on': 'Mute sound', 'mute.off': 'Unmute sound', back: 'Back', close: 'Close',
  'help.title': 'How to play', 'help.side': 'Change track', 'help.side.sub': 'Swipe left or right', 'help.up': 'Jump', 'help.up.sub': 'Swipe up',
  'help.down': 'Slide', 'help.down.sub': 'Swipe down', 'help.tap': 'Use your item', 'help.tap.sub': 'Tap the screen or the button',
  'help.keys': 'On a keyboard: arrows to move, space for the item.',
  'help.r1': 'You have 3 lives. An obstacle or a gap between wagons costs one.', 'help.r2': 'At level crossings, a car takes you out at once.',
  'help.r3': 'With friends, one player is the saboteur: they set traps, and win if nobody reaches the station.', 'help.r4': 'The jammer locks their controls for 5 seconds.',
  'lobby.title': 'Play with friends', 'lobby.name': 'Your name', 'lobby.create': 'Create a game', 'lobby.or': 'Got a code?', 'lobby.code': '4-letter code', 'lobby.join': 'Join',
  'lobby.creating': 'Creating the game…', 'lobby.joining': 'Joining the game…', 'lobby.room': 'Game code', 'lobby.invite': 'Invite', 'lobby.players': 'Players', 'lobby.host': 'host', 'lobby.you': 'you',
  'lobby.who': 'Who is the saboteur?', 'lobby.random': 'Random', 'lobby.cpu': 'The computer', 'lobby.sab': 'saboteur', 'lobby.bots': 'Fill up with computer runners', 'lobby.start': 'Start the race',
  'lobby.need': 'You need at least one runner. Invite a friend or add computer runners.', 'lobby.wait': 'The host is about to start the race…', 'lobby.leave': 'Leave',
  'lobby.free': 'Free seat', 'lobby.copied': 'Link copied. Send it to your friends.', 'lobby.share': 'Come and play {game}! Code: {code}',
  'sab.is.random': 'Saboteur picked at random', 'sab.is.cpu': 'The computer is the saboteur', 'sab.is.you': 'You are the saboteur', 'sab.is': '{name} is the saboteur',
  'err.name': 'Enter your name first.', 'err.code': 'The code has 4 letters.', 'err.offline': 'No internet connection.', 'err.server': 'The server is not responding. Try again.', 'err.notfound': 'No game with this code.',
  'err.started': 'The race has already started. Wait for the next one.', 'err.full': 'This game is full.', 'err.expired': 'This game has expired. Create a new one.', 'err.nohost': 'The host is not responding. They must keep the game open.',
  'err.connect': 'Your phones could not connect. Try the same Wi-Fi.', 'err.lost': 'Lost connection to the host.', 'err.create': 'Could not create the game. Try again.', 'err.door': 'Too many people joining at once. Try again.', 'err.many': 'Too many tries. Wait a little and try again.', 'err.unsupported': 'Multiplayer does not work in this browser.',
  'hud.tostation': 'to the station', 'hud.run': 'travelled', 'hud.lives': '{n} of 3 lives', 'hud.coins': '{n} coins', 'hud.pause': 'Pause', 'hud.pos': '{n}{o} of {t}', 'hud.noitem': 'No item', 'hud.use': 'Use: {item}', 'hud.near': 'Near miss!',
  'hud.watch': 'Watching {name}', 'hud.out': 'You are out', 'hud.slow': 'Slow connection…', 'hud.hint': 'Swipe to dodge', 'hud.shield': 'Shield active',
  'item.shield': 'Shield', 'item.turbo': 'Turbo', 'item.jammer': 'Jammer', 'item.flash': 'Flash',
  'warn.barricade': 'Barricade: jump!', 'warn.arc': 'Electric arc: change track!', 'warn.smoke': 'Smoke ahead', 'warn.oil': 'Oil: avoid it!', 'warn.decouple': 'Wagon uncoupled: change track!',
  'big.go': 'Run!', 'big.out': 'Out', 'big.arrived': 'Arrived!',
  'feed.hurt': '{who} loses a life', 'feed.hurt.me': 'You lose a life', 'feed.fall': '{who} falls between wagons', 'feed.fall.me': 'You fall between wagons', 'feed.carhit': '{who} is hit by a car', 'feed.carhit.me': 'You were hit by a car',
  'feed.out': '{who} is out', 'feed.out.me': 'You are out', 'feed.done': '{who} reaches the station', 'feed.done.me': 'You reach the station', 'feed.jam': '{who} jams the saboteur', 'feed.jam.me': 'Saboteur jammed for 5 s',
  'feed.flash': '{who} blinds {to}', 'feed.block': '{who} is saved by a shield', 'feed.block.me': 'Your shield held', 'feed.left': '{who} left the game', 'feed.takeover': 'The computer takes over as saboteur', 'feed.trap': 'The saboteur sets a trap', 'feed.checkpoint': '{n} m to go',
  'sab.title': 'You are the saboteur', 'sab.goal': 'Station in {n} m', 'sab.how': 'Pick a trap, then tap a track', 'sab.energy': 'Energy', 'sab.jam': 'Controls jammed', 'sab.lane': 'Set on track {n}', 'sab.no.poor': 'Not enough energy', 'sab.no.cool': 'This trap is recharging', 'sab.no.close': 'Too close to a runner', 'sab.no.blocked': 'You must leave them a way through', 'sab.no.place': 'It cannot be set here',
  'sab.out': 'out', 'sab.done': 'arrived', 'sab.map': 'Tracks ahead of the runners',
  'trap.barricade': 'Barricade', 'trap.arc': 'Arc', 'trap.smoke': 'Smoke', 'trap.oil': 'Oil', 'trap.decouple': 'Uncouple', 'trap.aria': '{trap}, cost {n}',
  'pause.title': 'Paused', 'pause.multi': 'The race goes on', 'pause.multi.sub': 'The others are still running. Hurry back!', 'pause.resume': 'Resume', 'pause.quit': 'Quit the game',
  'end.solo': 'End of the line', 'end.record': 'New record', 'end.solo.sub': 'Best: {n} m', 'end.runners': 'The runners win', 'end.runners.one': '{name} reached the station.', 'end.runners.n': '{n} runners reached the station.',
  'end.saboteur': 'The saboteur wins', 'end.saboteur.sub': 'Nobody reached the station.', 'end.won': 'You win', 'end.lost': 'You lose', 'end.dist': 'Distance', 'end.coins': 'Coins', 'end.traps': 'Traps landed', 'end.near': 'Near misses',
  'end.arrived': 'arrived', 'end.again': 'Play again', 'end.rematch': 'Rematch', 'end.wait': 'The host can start another race.', 'end.menu': 'Menu', 'end.leave': 'Leave', 'end.ranking': 'Ranking',
};

const ALL = { fr: FR, en: EN }, KEY = 'debout-lang';
const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
export let lang = ALL[saved()] ? saved() : /^fr/i.test(globalThis.navigator?.language || 'fr') ? 'fr' : 'en';
export function setLang(l) { if (!ALL[l]) return; lang = l; try { localStorage.setItem(KEY, l); } catch { /* storage blocked: keep it for this visit */ } }
export const has = (k) => k in FR;
// The server answers with French sentences: find their key so they can be shown in English too.
const plain = (x) => String(x).replace(/'/g, '’'), FROM_FR = new Map(Object.entries(FR).filter(([k]) => k.startsWith('err.')).map(([k, v]) => [plain(v), k]));
// Unknown keys come back as they are, so a ready-made sentence can be passed wherever a key is expected.
export const t = (k, v = {}) => String(ALL[lang][k] ?? ALL[lang][FROM_FR.get(plain(k))] ?? k ?? '').replace(/\{(\w+)\}/g, (m, x) => v[x] ?? m);
export const ordinal = (n) => (lang === 'fr' ? (n === 1 ? 'er' : 'e') : n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');
export const missing = () => [...Object.keys(FR).filter((k) => !(k in EN)), ...Object.keys(EN).filter((k) => !(k in FR))];
