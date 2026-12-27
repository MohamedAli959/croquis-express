// Every string of the game, French and English. Keys are shared by ui.js, main.js and net.js.
export const NAME = 'Dernier Debout';

const FR = {
  // loading
  'load.title': 'Le tram arrive', 'load.fail': 'Le jeu n’a pas pu se charger.', 'load.retry': 'Réessayer',
  // menu
  'menu.solo': 'Solo', 'menu.solo.sub': 'Va le plus loin possible',
  'menu.friends': 'Jouer avec des potes', 'menu.friends.sub': 'De 2 à 6, avec ou sans saboteur',
  'menu.help': 'Comment jouer', 'menu.nomulti': 'Pas disponible dans ce navigateur',
  'lang.to': 'EN', 'lang.label': 'Switch to English', 'mute.on': 'Couper le son', 'mute.off': 'Remettre le son', back: 'Retour', close: 'Fermer',
  // help
  'help.title': 'Comment jouer', 'help.side': 'Changer de voie', 'help.side.sub': 'Glisse à gauche ou à droite', 'help.up': 'Sauter', 'help.up.sub': 'Glisse vers le haut',
  'help.down': 'Glisser au sol', 'help.down.sub': 'Glisse vers le bas', 'help.tap': 'Utiliser ton objet', 'help.tap.sub': 'Touche l’écran ou le bouton',
  'help.keys': 'Au clavier : flèches pour bouger, espace pour l’objet.',
  'help.r1': 'Tu as 3 vies. Un obstacle ou un trou entre deux trams en coûte une.', 'help.r2': 'Aux passages à niveau, une voiture t’élimine d’un coup.',
  'help.r3': 'Les coffres donnent des pouvoirs : ils ralentissent les autres, sans jamais les éliminer.', 'help.r4': 'Avec un saboteur, un joueur pose des pièges. Il gagne si personne n’arrive au terminus.',
  // lobby
  'lobby.title': 'Jouer avec des potes', 'lobby.name': 'Ton prénom', 'lobby.create': 'Créer une partie', 'lobby.or': 'Tu as reçu un code ?', 'lobby.code': 'Code à 4 lettres', 'lobby.join': 'Rejoindre',
  'lobby.creating': 'Création de la partie…', 'lobby.joining': 'Connexion à la partie…', 'lobby.room': 'Code de la partie', 'lobby.invite': 'Inviter', 'lobby.players': 'Joueurs', 'lobby.host': 'hôte', 'lobby.you': 'toi',
  'lobby.who': 'Qui sabote ?', 'lobby.random': 'Au hasard', 'lobby.cpu': 'L’ordinateur', 'lobby.sab': 'saboteur', 'lobby.bots': 'Ajouter des coureurs du jeu', 'lobby.start': 'Lancer la course',
  'lobby.need': 'Il faut au moins un coureur. Invite un pote ou ajoute des coureurs du jeu.', 'lobby.wait': 'L’hôte va lancer la course…', 'lobby.leave': 'Quitter',
  'lobby.free': 'Place libre', 'lobby.copied': 'Lien copié. Envoie-le à tes potes.', 'lobby.share': 'Viens jouer à {game} ! Code : {code}',
  'sab.is.random': 'Saboteur tiré au hasard', 'sab.is.cpu': 'L’ordinateur sabote', 'sab.is.you': 'Tu es le saboteur', 'sab.is': '{name} sabote',
  // errors
  'err.name': 'Mets d’abord ton prénom.', 'err.code': 'Le code fait 4 lettres.', 'err.offline': 'Pas de connexion internet.', 'err.server': 'Le serveur ne répond pas. Réessaie.', 'err.notfound': 'Aucune partie avec ce code.',
  'err.started': 'La course a déjà commencé. Attends la prochaine.', 'err.full': 'La partie est complète.', 'err.expired': 'La partie a expiré. Crée-en une autre.', 'err.nohost': 'L’hôte ne répond pas. Il doit garder le jeu ouvert.',
  'err.connect': 'Connexion impossible entre vos téléphones. Essayez sur le même Wi-Fi.', 'err.lost': 'Connexion perdue avec l’hôte.', 'err.create': 'Impossible de créer la partie, réessaie.', 'err.door': 'Trop de monde à la porte, réessaie.', 'err.many': 'Trop d’essais. Réessaie un peu plus tard.', 'err.unsupported': 'Le jeu à plusieurs ne marche pas dans ce navigateur.',
  // hud
  'hud.tostation': 'avant le terminus', 'hud.run': 'parcourus', 'hud.lives': '{n} vies sur 3', 'hud.coins': '{n} pièces', 'hud.pause': 'Pause', 'hud.pos': '{n}{o} sur {t}', 'hud.noitem': 'Aucun objet', 'hud.use': 'Utiliser : {item}', 'hud.near': 'Frôlé !',
  'hud.watch': 'Tu regardes {name}', 'hud.out': 'Tu es éliminé', 'hud.slow': 'Connexion lente…', 'hud.hint': 'Glisse le doigt pour esquiver', 'hud.shield': 'Bouclier actif',
  'item.shield': 'Bouclier', 'item.turbo': 'Turbo', 'item.jammer': 'Brouilleur', 'item.flash': 'Éblouir',
  'warn.barricade': 'Barrage : saute !', 'warn.arc': 'Arc électrique : change de voie !', 'warn.smoke': 'Fumée droit devant', 'warn.oil': 'Huile : évite-la !', 'warn.decouple': 'Tram décroché : change de voie !',
  // countdown
  'big.go': 'Cours !', 'big.out': 'Éliminé', 'big.arrived': 'Terminus !',
  // feed ({who} is the runner; .me when it is you)
  'feed.hurt': '{who} perd une vie', 'feed.hurt.me': 'Tu perds une vie', 'feed.fall': '{who} tombe entre deux trams', 'feed.fall.me': 'Tu tombes entre deux trams', 'feed.carhit': '{who} se fait renverser', 'feed.carhit.me': 'Tu t’es fait renverser',
  'feed.out': '{who} est éliminé', 'feed.out.me': 'Tu es éliminé', 'feed.done': '{who} arrive au terminus', 'feed.done.me': 'Tu arrives au terminus', 'feed.jam': '{who} brouille le saboteur', 'feed.jam.me': 'Saboteur brouillé 5 s',
  'feed.flash': '{who} éblouit {to}', 'feed.block': '{who} encaisse avec son bouclier', 'feed.block.me': 'Ton bouclier a tenu', 'feed.left': '{who} a quitté la partie', 'feed.takeover': 'L’ordinateur devient le saboteur', 'feed.trap': 'Le saboteur pose un piège', 'feed.checkpoint': 'Encore {n} m',
  // saboteur
  'sab.title': 'Tu es le saboteur', 'sab.goal': 'Terminus à {n} m', 'sab.how': 'Choisis un piège, puis touche une voie', 'sab.energy': 'Énergie', 'sab.jam': 'Commandes brouillées', 'sab.lane': 'Poser sur la voie {n}', 'sab.no.poor': 'Pas assez d’énergie', 'sab.no.cool': 'Ce piège se recharge', 'sab.no.close': 'Trop près d’un coureur', 'sab.no.blocked': 'Il faut leur laisser un passage', 'sab.no.place': 'Impossible de le poser ici',
  'sab.out': 'éliminé', 'sab.done': 'arrivé', 'sab.map': 'Voies devant les coureurs',
  'trap.barricade': 'Barrage', 'trap.arc': 'Arc', 'trap.smoke': 'Fumée', 'trap.oil': 'Huile', 'trap.decouple': 'Dételer', 'trap.aria': '{trap}, coût {n}',
  // pause
  'pause.title': 'Pause', 'pause.multi': 'La course continue', 'pause.multi.sub': 'Les autres courent toujours. Reviens vite !', 'pause.resume': 'Reprendre', 'pause.quit': 'Quitter la partie',
  // results
  'end.solo': 'Fin de la course', 'end.record': 'Nouveau record', 'end.solo.sub': 'Record : {n} m', 'end.runners': 'Les coureurs gagnent', 'end.runners.one': '{name} est au terminus.', 'end.runners.n': '{n} coureurs sont au terminus.',
  'end.saboteur': 'Le saboteur gagne', 'end.saboteur.sub': 'Personne n’a atteint le terminus.', 'end.won': 'Gagné', 'end.lost': 'Perdu', 'end.dist': 'Distance', 'end.coins': 'Pièces', 'end.traps': 'Pièges réussis', 'end.near': 'Frôlés',
  'end.arrived': 'arrivé', 'end.again': 'Rejouer', 'end.rematch': 'Revanche', 'end.wait': 'L’hôte peut relancer une course.', 'end.menu': 'Menu', 'end.leave': 'Quitter', 'end.ranking': 'Classement',
  // v3: city, day and night, powers, missions, look
  'menu.solo.best': 'Ton record : {n} m', 'menu.day': 'Défi du jour', 'menu.day.sub': 'Le même parcours pour tous', 'menu.day.best': 'Ton meilleur : {n} m', 'menu.look': 'Mon perso',
  'menu.missions': 'Missions', 'menu.bank': '{n} pièces', 'help.cable': 'Le câble',
  'help.cable.sub': 'Saute sous la poignée jaune : tu files au-dessus de tout. À gauche ou à droite, tu changes de câble. Vers le haut, juste avant la fin : grand saut.',
  'help.r5': 'Frôle, glisse sur un câble, ramasse les pièces en ligne : ton combo multiplie tes pièces.', 'look.title': 'Mon perso', 'look.ok': 'C’est bon', 'look.buy': 'Débloquer pour {n} pièces',
  'look.poor': 'Il te manque {n} pièces', 'look.prev': 'Perso précédent', 'look.next': 'Perso suivant', 'look.color': 'Couleur {n}', 'look.locked': '{name}, {n} pièces',
  'look.taken': '{name}, déjà prise', 'look.change': 'Changer', 'look.people': 'Perso', 'look.colors': 'Couleur', 'who.0': 'Sacha', 'who.1': 'Charlie', 'who.2': 'Alix', 'who.3': 'Noa', 'who.4': 'Sam',
  'who.5': 'Lou', 'color.0': 'Orange', 'color.1': 'Vert', 'color.2': 'Blanc', 'color.3': 'Rouge', 'color.4': 'Bleu', 'color.5': 'Violet', 'color.6': 'Jaune', 'color.7': 'Rose', 'color.8': 'Turquoise',
  'color.9': 'Noir', 'color.10': 'Doré', 'color.11': 'Citron néon', 'mission.cable1': 'Attrape un câble', 'mission.coin40': 'Ramasse 40 pièces en une course', 'mission.dist500': 'Cours 500 m',
  'mission.near3': 'Frôle 3 voitures en une course', 'mission.evening': 'Cours jusqu’au soir (1 km)', 'mission.crate5': 'Ouvre 5 coffres', 'mission.cable3': 'Attrape 3 câbles en une course',
  'mission.combo3': 'Monte ton combo à x3', 'mission.runs5': 'Fais 5 courses', 'mission.power3': 'Utilise 3 pouvoirs', 'mission.coin300': 'Ramasse 300 pièces',
  'mission.city2': 'Atteins la deuxième ville', 'mission.race1': 'Cours avec des potes', 'mission.near6': 'Frôle 6 voitures en une course', 'mission.clean700': 'Cours 700 m sans te blesser',
  'mission.daily1': 'Joue le défi du jour', 'mission.sabwin1': 'Gagne en saboteur', 'mission.combo5': 'Monte ton combo à x5', 'mission.cable15': 'Attrape 15 câbles',
  'mission.city3': 'Atteins la troisième ville', 'mission.done': 'Mission réussie', 'lobby.none': 'Personne (duel)', 'plan.alone': 'Il manque un pote : envoie-lui le code.',
  'plan.cpu1': 'Toi, seul face à l’ordinateur qui sabote.', 'plan.duel': 'Toi contre {a}, sans saboteur.', 'plan.race': 'Course à {n}, sans saboteur.',
  'plan.cpu': 'Vous courez à {n}, l’ordinateur sabote.', 'plan.you1': 'Tu sabotes, {a} court.', 'plan.you': 'Tu sabotes, les {n} autres courent.', 'plan.they1': '{a} sabote, tu cours.',
  'plan.they': '{a} sabote, les {n} autres courent.', 'plan.random2': 'Toi et {a} : le hasard choisit qui court et qui sabote.', 'plan.random': 'Le hasard choisit le saboteur, les {n} autres courent.',
  'plan.bots': 'Des coureurs du jeu complètent la course.', 'plan.solobots': 'Toi contre des coureurs du jeu, sans saboteur.', 'plan.random1': 'Tu sabotes les coureurs du jeu.',
  'hud.combo': 'Combo x{n}', 'hud.cable': 'Saute pour attraper le câble !', 'hud.zip': 'Au bout du câble, glisse vers le haut : grand saut !', 'hud.rival': '{name} : {n} m',
  'hud.rival.left': 'encore {n} m', 'hud.rival.beat': '{name} est battu !', 'hud.km': '{n} km', 'hud.glue': 'Semelles collées', 'hud.paint': 'Éclaboussé', 'item.glue': 'Colle',
  'item.paint': 'Peinture', 'item.swap': 'Échange', 'feed.flash.me': 'Tu éblouis {to}', 'feed.flash.to': '{who} t’éblouit', 'feed.glue': '{who} colle {to}', 'feed.glue.me': 'Tu colles {to}',
  'feed.glue.to': '{who} colle tes semelles', 'feed.paint': '{who} éclabousse {to}', 'feed.paint.me': 'Tu éclabousses {to}', 'feed.paint.to': '{who} t’éclabousse',
  'feed.swap': '{who} échange sa place avec {to}', 'feed.swap.me': 'Tu prends la place de {to}', 'feed.swap.to': '{who} prend ta place', 'feed.miss': 'Personne à portée',
  'feed.mission': 'Mission réussie : +{n}', 'city.port': 'Port-Mirabelle', 'city.medina': 'Dar Zaytoun', 'city.neon': 'Voltaville', 'city.nord': 'Skarholm', 'city.evening': 'Le soir tombe',
  'mark.best': 'Ton record : {m} m', 'city.night': 'Il fait nuit', 'city.morning': 'Le jour se lève', 'end.day': 'Défi du jour', 'end.duel.won': 'Tu gagnes le duel', 'end.duel.lost': '{name} gagne le duel',
  'end.race.won': 'Tu gagnes la course', 'end.race.lost': '{name} gagne la course', 'end.race.sub': 'Tu finis {n}{o} sur {t}.', 'end.nobody': 'Personne n’a atteint le terminus.',
  'end.next': 'Encore {n} m avant {city}', 'end.earned': '+{n} pièces', 'end.combo': 'Combo max x{n}', 'end.bank': 'Tu as {n} pièces', 'end.challenge': 'Défier un ami',
  'end.beat': 'Tu bats {name} de {n} m', 'end.miss': 'Il te manquait {n} m pour battre {name}', 'defi.title': '{name} te défie', 'defi.anon': 'Un pote te défie', 'defi.goal': 'Fais mieux que {n} m',
  'defi.sub': 'Même parcours. La marque sur la voie montre où la course s’est arrêtée.', 'defi.go': 'Relever le défi', 'defi.later': 'Plus tard',
  'defi.share': 'J’ai fait {n} m à {game}. Tu fais mieux ?', 'defi.copied': 'Lien copié. Envoie-le à ton ami.', 'defi.friend': 'Ton pote', 'defi.name': 'Ton prénom, pour signer le défi',
  'defi.send': 'Envoyer le défi',
};

const EN = {
  'load.title': 'The tram is on its way', 'load.fail': 'The game could not load.', 'load.retry': 'Try again',
  'menu.solo': 'Solo', 'menu.solo.sub': 'Go as far as you can', 'menu.friends': 'Play with friends', 'menu.friends.sub': '2 to 6, with or without a saboteur',
  'menu.help': 'How to play', 'menu.nomulti': 'Not available in this browser',
  'lang.to': 'FR', 'lang.label': 'Passer en français', 'mute.on': 'Mute sound', 'mute.off': 'Unmute sound', back: 'Back', close: 'Close',
  'help.title': 'How to play', 'help.side': 'Change track', 'help.side.sub': 'Swipe left or right', 'help.up': 'Jump', 'help.up.sub': 'Swipe up',
  'help.down': 'Slide', 'help.down.sub': 'Swipe down', 'help.tap': 'Use your item', 'help.tap.sub': 'Tap the screen or the button',
  'help.keys': 'On a keyboard: arrows to move, space for the item.',
  'help.r1': 'You have 3 lives. An obstacle or a gap between trams costs one.', 'help.r2': 'At level crossings, a car takes you out at once.',
  'help.r3': 'Chests give powers: they slow the others down, but never knock them out.', 'help.r4': 'With a saboteur, one player sets traps. They win if nobody reaches the terminus.',
  'lobby.title': 'Play with friends', 'lobby.name': 'Your name', 'lobby.create': 'Create a game', 'lobby.or': 'Got a code?', 'lobby.code': '4-letter code', 'lobby.join': 'Join',
  'lobby.creating': 'Creating the game…', 'lobby.joining': 'Joining the game…', 'lobby.room': 'Game code', 'lobby.invite': 'Invite', 'lobby.players': 'Players', 'lobby.host': 'host', 'lobby.you': 'you',
  'lobby.who': 'Who is the saboteur?', 'lobby.random': 'Random', 'lobby.cpu': 'The computer', 'lobby.sab': 'saboteur', 'lobby.bots': 'Add computer runners', 'lobby.start': 'Start the race',
  'lobby.need': 'You need at least one runner. Invite a friend or add computer runners.', 'lobby.wait': 'The host is about to start the race…', 'lobby.leave': 'Leave',
  'lobby.free': 'Free seat', 'lobby.copied': 'Link copied. Send it to your friends.', 'lobby.share': 'Come and play {game}! Code: {code}',
  'sab.is.random': 'Saboteur picked at random', 'sab.is.cpu': 'The computer is the saboteur', 'sab.is.you': 'You are the saboteur', 'sab.is': '{name} is the saboteur',
  'err.name': 'Enter your name first.', 'err.code': 'The code has 4 letters.', 'err.offline': 'No internet connection.', 'err.server': 'The server is not responding. Try again.', 'err.notfound': 'No game with this code.',
  'err.started': 'The race has already started. Wait for the next one.', 'err.full': 'This game is full.', 'err.expired': 'This game has expired. Create a new one.', 'err.nohost': 'The host is not responding. They must keep the game open.',
  'err.connect': 'Your phones could not connect. Try the same Wi-Fi.', 'err.lost': 'Lost connection to the host.', 'err.create': 'Could not create the game. Try again.', 'err.door': 'Too many people joining at once. Try again.', 'err.many': 'Too many tries. Wait a little and try again.', 'err.unsupported': 'Multiplayer does not work in this browser.',
  'hud.tostation': 'to the terminus', 'hud.run': 'travelled', 'hud.lives': '{n} of 3 lives', 'hud.coins': '{n} coins', 'hud.pause': 'Pause', 'hud.pos': '{n}{o} of {t}', 'hud.noitem': 'No item', 'hud.use': 'Use: {item}', 'hud.near': 'Near miss!',
  'hud.watch': 'Watching {name}', 'hud.out': 'You are out', 'hud.slow': 'Slow connection…', 'hud.hint': 'Swipe to dodge', 'hud.shield': 'Shield active',
  'item.shield': 'Shield', 'item.turbo': 'Turbo', 'item.jammer': 'Jammer', 'item.flash': 'Dazzle',
  'warn.barricade': 'Barricade: jump!', 'warn.arc': 'Electric arc: change track!', 'warn.smoke': 'Smoke ahead', 'warn.oil': 'Oil: avoid it!', 'warn.decouple': 'Tram uncoupled: change track!',
  'big.go': 'Run!', 'big.out': 'Out', 'big.arrived': 'Terminus!',
  'feed.hurt': '{who} loses a life', 'feed.hurt.me': 'You lose a life', 'feed.fall': '{who} falls between trams', 'feed.fall.me': 'You fall between trams', 'feed.carhit': '{who} is hit by a car', 'feed.carhit.me': 'You were hit by a car',
  'feed.out': '{who} is out', 'feed.out.me': 'You are out', 'feed.done': '{who} reaches the terminus', 'feed.done.me': 'You reach the terminus', 'feed.jam': '{who} jams the saboteur', 'feed.jam.me': 'Saboteur jammed for 5 s',
  'feed.flash': '{who} dazzles {to}', 'feed.block': '{who} is saved by a shield', 'feed.block.me': 'Your shield held', 'feed.left': '{who} left the game', 'feed.takeover': 'The computer takes over as saboteur', 'feed.trap': 'The saboteur sets a trap', 'feed.checkpoint': '{n} m to go',
  'sab.title': 'You are the saboteur', 'sab.goal': 'Terminus in {n} m', 'sab.how': 'Pick a trap, then tap a track', 'sab.energy': 'Energy', 'sab.jam': 'Controls jammed', 'sab.lane': 'Set on track {n}', 'sab.no.poor': 'Not enough energy', 'sab.no.cool': 'This trap is recharging', 'sab.no.close': 'Too close to a runner', 'sab.no.blocked': 'You must leave them a way through', 'sab.no.place': 'It cannot be set here',
  'sab.out': 'out', 'sab.done': 'arrived', 'sab.map': 'Tracks ahead of the runners',
  'trap.barricade': 'Barricade', 'trap.arc': 'Arc', 'trap.smoke': 'Smoke', 'trap.oil': 'Oil', 'trap.decouple': 'Uncouple', 'trap.aria': '{trap}, cost {n}',
  'pause.title': 'Paused', 'pause.multi': 'The race goes on', 'pause.multi.sub': 'The others are still running. Hurry back!', 'pause.resume': 'Resume', 'pause.quit': 'Quit the game',
  'end.solo': 'End of the run', 'end.record': 'New record', 'end.solo.sub': 'Best: {n} m', 'end.runners': 'The runners win', 'end.runners.one': '{name} made it to the terminus.', 'end.runners.n': '{n} runners made it to the terminus.',
  'end.saboteur': 'The saboteur wins', 'end.saboteur.sub': 'Nobody reached the terminus.', 'end.won': 'You win', 'end.lost': 'You lose', 'end.dist': 'Distance', 'end.coins': 'Coins', 'end.traps': 'Traps landed', 'end.near': 'Near misses',
  'end.arrived': 'arrived', 'end.again': 'Play again', 'end.rematch': 'Rematch', 'end.wait': 'The host can start another race.', 'end.menu': 'Menu', 'end.leave': 'Leave', 'end.ranking': 'Ranking',
  // v3: city, day and night, powers, missions, look
  'menu.solo.best': 'Your best: {n} m', 'menu.day': 'Challenge of the day', 'menu.day.sub': 'The same course for everyone', 'menu.day.best': 'Your best: {n} m', 'menu.look': 'My runner',
  'menu.missions': 'Missions', 'menu.bank': '{n} coins', 'help.cable': 'The cable',
  'help.cable.sub': 'Jump under the yellow handle and glide above everything. Left or right switches cable. Up, just before the end: big jump.',
  'help.r5': 'Near misses, cables and lines of coins raise your combo, which multiplies your coins.', 'look.title': 'My runner', 'look.ok': 'Done', 'look.buy': 'Unlock for {n} coins',
  'look.poor': 'You need {n} more coins', 'look.prev': 'Previous runner', 'look.next': 'Next runner', 'look.color': 'Colour {n}', 'look.locked': '{name}, {n} coins',
  'look.taken': '{name}, already taken', 'look.change': 'Change', 'look.people': 'Runner', 'look.colors': 'Colour', 'who.0': 'Sacha', 'who.1': 'Charlie', 'who.2': 'Alix', 'who.3': 'Noa',
  'who.4': 'Sam', 'who.5': 'Lou', 'color.0': 'Orange', 'color.1': 'Green', 'color.2': 'White', 'color.3': 'Red', 'color.4': 'Blue', 'color.5': 'Purple', 'color.6': 'Yellow', 'color.7': 'Pink',
  'color.8': 'Turquoise', 'color.9': 'Black', 'color.10': 'Gold', 'color.11': 'Neon lime', 'mission.cable1': 'Grab a cable', 'mission.coin40': 'Collect 40 coins in one run',
  'mission.dist500': 'Run 500 m', 'mission.near3': 'Narrowly miss 3 cars in one run', 'mission.evening': 'Run until evening (1 km)', 'mission.crate5': 'Open 5 chests',
  'mission.cable3': 'Grab 3 cables in one run', 'mission.combo3': 'Reach a x3 combo', 'mission.runs5': 'Finish 5 runs', 'mission.power3': 'Use 3 powers', 'mission.coin300': 'Collect 300 coins',
  'mission.city2': 'Reach the second city', 'mission.race1': 'Run with friends', 'mission.near6': 'Narrowly miss 6 cars in one run', 'mission.clean700': 'Run 700 m without getting hurt',
  'mission.daily1': 'Play the challenge of the day', 'mission.sabwin1': 'Win as the saboteur', 'mission.combo5': 'Reach a x5 combo', 'mission.cable15': 'Grab 15 cables',
  'mission.city3': 'Reach the third city', 'mission.done': 'Mission complete', 'lobby.none': 'Nobody (duel)', 'plan.alone': 'You need one more friend: send them the code.',
  'plan.cpu1': 'You alone against the computer saboteur.', 'plan.duel': 'You against {a}, no saboteur.', 'plan.race': 'A race for {n}, no saboteur.',
  'plan.cpu': '{n} of you run, the computer sabotages.', 'plan.you1': 'You sabotage, {a} runs.', 'plan.you': 'You sabotage, the {n} others run.', 'plan.they1': '{a} sabotages, you run.',
  'plan.they': '{a} sabotages, the {n} others run.', 'plan.random2': 'You and {a}: chance decides who runs and who sabotages.', 'plan.random': 'Chance picks the saboteur, the {n} others run.',
  'plan.bots': 'Computer runners fill up the race.', 'plan.solobots': 'You against computer runners, no saboteur.', 'plan.random1': 'You sabotage the computer runners.', 'hud.combo': 'Combo x{n}',
  'hud.cable': 'Jump to grab the cable!', 'hud.zip': 'At the end of the cable, swipe up: big jump!', 'hud.rival': '{name}: {n} m', 'hud.rival.left': '{n} m to go', 'hud.rival.beat': 'You beat {name}!',
  'hud.km': '{n} km', 'hud.glue': 'Sticky shoes', 'hud.paint': 'Splashed', 'item.glue': 'Glue', 'item.paint': 'Paint', 'item.swap': 'Swap', 'feed.flash.me': 'You dazzle {to}',
  'feed.flash.to': '{who} dazzles you', 'feed.glue': '{who} glues {to}', 'feed.glue.me': 'You glue {to}', 'feed.glue.to': '{who} glues your shoes', 'feed.paint': '{who} splashes {to}',
  'feed.paint.me': 'You splash {to}', 'feed.paint.to': '{who} splashes you', 'feed.swap': '{who} swaps places with {to}', 'feed.swap.me': 'You take the place of {to}',
  'feed.swap.to': '{who} takes your place', 'feed.miss': 'Nobody in range', 'feed.mission': 'Mission complete: +{n}', 'city.port': 'Port-Mirabelle', 'city.medina': 'Dar Zaytoun',
  'city.neon': 'Voltaville', 'city.nord': 'Skarholm', 'city.evening': 'Evening is falling', 'mark.best': 'Your best: {m} m', 'city.night': 'Night has come', 'city.morning': 'The sun is rising', 'end.day': 'Challenge of the day',
  'end.duel.won': 'You win the duel', 'end.duel.lost': '{name} wins the duel', 'end.race.won': 'You win the race', 'end.race.lost': '{name} wins the race', 'end.race.sub': 'You finish {n}{o} of {t}.',
  'end.nobody': 'Nobody reached the terminus.', 'end.next': '{n} m to go before {city}', 'end.earned': '+{n} coins', 'end.combo': 'Best combo x{n}', 'end.bank': 'You have {n} coins',
  'end.challenge': 'Challenge a friend', 'end.beat': 'You beat {name} by {n} m', 'end.miss': '{n} m short of beating {name}', 'defi.title': '{name} challenges you',
  'defi.anon': 'A friend challenges you', 'defi.goal': 'Beat {n} m', 'defi.sub': 'Same course. The mark on the track shows where the run ended.', 'defi.go': 'Take the challenge', 'defi.later': 'Later',
  'defi.share': 'I ran {n} m in {game}. Can you beat that?', 'defi.copied': 'Link copied. Send it to your friend.', 'defi.friend': 'Your friend', 'defi.name': 'Your name, to sign the challenge',
  'defi.send': 'Send the challenge',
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
