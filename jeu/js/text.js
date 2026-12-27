// Every string of the game, French and English. Keys are shared by ui.js, main.js and net.js.
export const NAME = 'Dernier Debout';

const FR = {
  // loading
  'load.title': 'Tout le monde monte', 'load.fail': 'Le jeu n’a pas pu se charger.', 'load.retry': 'Réessayer',
  // menu
  'menu.solo': 'Solo', 'menu.solo.sub': '10 km, le plus vite possible',
  'menu.friends': 'Jouer avec des potes', 'menu.friends.sub': 'De 2 à 6, avec ou sans saboteur',
  'menu.help': 'Comment jouer', 'menu.nomulti': 'Pas disponible dans ce navigateur',
  'lang.to': 'EN', 'lang.label': 'Switch to English', 'mute.on': 'Couper le son', 'mute.off': 'Remettre le son', back: 'Retour', close: 'Fermer',
  // help
  'help.title': 'Comment jouer', 'help.side': 'Changer de voie', 'help.side.sub': 'Glisse à gauche ou à droite', 'help.up': 'Sauter', 'help.up.sub': 'Glisse vers le haut',
  'help.down': 'Glisser au sol', 'help.down.sub': 'Glisse vers le bas', 'help.tap': 'Utiliser ton objet', 'help.tap.sub': 'Touche l’écran ou le bouton',
  'help.keys': 'Au clavier : flèches pour bouger, espace pour l’objet.',
  'help.r1': 'Pas de vies, pas d’éliminés. Après un choc, tu es essoufflé : tu repars doucement et les autres te rattrapent.', 'help.r2': '10 km, cinq villes, jour et nuit. Tu cours sur des trams, des bus, des trains, des bateaux.',
  'help.r3': 'Les coffres donnent des pouvoirs pour ralentir les autres.', 'help.r4': 'Le saboteur pose des pièges. Il gagne s’il fait tomber les coureurs assez de fois avant la première arrivée.',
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
  'hud.coins': '{n} pièces', 'hud.pause': 'Pause', 'hud.pos': '{n}{o} sur {t}', 'hud.noitem': 'Aucun objet', 'hud.use': 'Utiliser : {item}', 'hud.near': 'Frôlé !',
  'hud.watch': 'Tu regardes {name}', 'hud.slow': 'Connexion lente…', 'hud.hint': 'Glisse le doigt pour esquiver', 'hud.shield': 'Bouclier actif',
  'item.shield': 'Bouclier', 'item.turbo': 'Turbo', 'item.jammer': 'Brouilleur', 'item.flash': 'Éblouir',
  'warn.barricade': 'Saute !', 'warn.arc': 'Change de voie !', 'warn.smoke': 'Regarde bien devant', 'warn.oil': 'Évite la flaque !', 'warn.decouple': 'Change de voie !',
  // countdown
  'big.go': 'Cours !', 'big.arrived': 'Terminus !',
  // feed ({who} is the runner; .me when it is you)
  'feed.hurt': '{who} tombe', 'feed.hurt.me': 'Aïe ! Tu repars doucement', 'feed.fall': '{who} tombe dans un trou', 'feed.fall.me': 'Aïe ! Tu repars doucement', 'feed.carhit': '{who} percute une voiture', 'feed.carhit.me': 'Aïe, une voiture ! Tu repars doucement',
  'feed.done': '{who} arrive au terminus', 'feed.done.me': 'Tu arrives au terminus', 'feed.jam': '{who} brouille le saboteur', 'feed.jam.me': 'Saboteur brouillé 5 s',
  'feed.flash': '{who} éblouit {to}', 'feed.block': '{who} encaisse avec son bouclier', 'feed.block.me': 'Ton bouclier a tenu', 'feed.left': '{who} a quitté la partie', 'feed.takeover': 'L’ordinateur devient le saboteur', 'feed.trap': 'Le saboteur pose un piège', 
  // saboteur
  'sab.title': 'Tu es le saboteur', 'sab.how': 'Choisis un piège, puis touche une voie', 'sab.energy': 'Énergie', 'sab.jam': 'Commandes brouillées', 'sab.lane': 'Poser sur la voie {n}', 'sab.no.poor': 'Pas assez d’énergie', 'sab.no.cool': 'Ce piège se recharge', 'sab.no.close': 'Trop près d’un coureur', 'sab.no.blocked': 'Il faut leur laisser un passage', 'sab.no.place': 'Impossible de le poser ici',
  'sab.done': 'arrivé', 'sab.map': 'Voies devant les coureurs',
  'trap.barricade': 'Barrage', 'trap.arc': 'Éclair', 'trap.smoke': 'Fumée', 'trap.oil': 'Huile', 'trap.decouple': 'Dételer', 'trap.aria': '{trap}, coût {n}',
  // pause
  'pause.title': 'Pause', 'pause.multi': 'La course continue', 'pause.multi.sub': 'Les autres courent toujours. Reviens vite !', 'pause.resume': 'Reprendre', 'pause.quit': 'Quitter la partie',
  // results
  'end.solo': 'Arrivé !', 'end.record': 'Nouveau record', 'end.runners': 'Les coureurs gagnent', 
  'end.saboteur': 'Le saboteur gagne', 'end.won': 'Gagné', 'end.lost': 'Perdu', 
  'end.arrived': 'arrivé', 'end.again': 'Rejouer', 'end.rematch': 'Revanche', 'end.wait': 'L’hôte peut relancer une course.', 'end.menu': 'Menu', 'end.leave': 'Quitter', 'end.ranking': 'Classement',
  // v3: city, day and night, powers, missions, look
  'menu.solo.best': 'Ton record : {n}', 'menu.day': 'Défi du jour', 'menu.day.sub': 'Le même parcours pour tous', 'menu.day.best': 'Ton temps : {n}', 
  'menu.missions': 'Missions', 'menu.bank': '{n} pièces', 
  'help.cable.sub': 'Saute sous la poignée jaune : tu files au-dessus de tout. À gauche ou à droite, tu changes de câble. Vers le haut, juste avant la fin : grand saut.',
  'help.r5': 'Frôle, glisse sur un câble, ramasse les pièces en ligne : ton combo multiplie tes pièces.', 
  
  'color.0': 'Orange', 'color.1': 'Vert', 'color.2': 'Blanc', 'color.3': 'Rouge', 'color.4': 'Bleu', 'color.5': 'Violet', 'color.6': 'Jaune', 'color.7': 'Rose', 'color.8': 'Turquoise',
  'color.9': 'Noir', 'color.10': 'Doré', 'color.11': 'Citron néon', 
  
  
  
  'lobby.none': 'Personne (duel)', 'plan.alone': 'Il manque un pote : envoie-lui le code.',
  'plan.cpu1': 'Toi, seul face à l’ordinateur qui sabote.', 'plan.duel': 'Toi contre {a}, sans saboteur.', 'plan.race': 'Course à {n}, sans saboteur.',
  'plan.cpu': 'Vous courez à {n}, l’ordinateur sabote.', 'plan.you1': 'Tu sabotes, {a} court.', 'plan.you': 'Tu sabotes, les {n} autres courent.', 'plan.they1': '{a} sabote, tu cours.',
  'plan.they': '{a} sabote, les {n} autres courent.', 'plan.random2': 'Toi et {a} : le hasard choisit qui court et qui sabote.', 'plan.random': 'Le hasard choisit le saboteur, les {n} autres courent.',
  'plan.bots': 'Des coureurs du jeu complètent la course.', 'plan.solobots': 'Toi contre des coureurs du jeu, sans saboteur.', 'plan.random1': 'Tu sabotes les coureurs du jeu.',
  'hud.combo': 'Combo x{n}', 'hud.cable': 'Saute pour attraper le câble !', 'hud.zip': 'Au bout du câble, glisse vers le haut : grand saut !', 'hud.rival': '{name} : {n} m',
  'hud.rival.beat': '{name} est battu !', 'hud.km': '{n} km', 'hud.glue': 'Semelles collées', 'hud.paint': 'Éclaboussé', 'item.glue': 'Colle',
  'item.paint': 'Peinture', 'item.swap': 'Échange', 'feed.flash.me': 'Tu éblouis {to}', 'feed.flash.to': '{who} t’éblouit', 'feed.glue': '{who} colle {to}', 'feed.glue.me': 'Tu colles {to}',
  'feed.glue.to': '{who} colle tes semelles', 'feed.paint': '{who} éclabousse {to}', 'feed.paint.me': 'Tu éclabousses {to}', 'feed.paint.to': '{who} t’éclabousse',
  'feed.swap': '{who} échange sa place avec {to}', 'feed.swap.me': 'Tu prends la place de {to}', 'feed.swap.to': '{who} prend ta place', 'feed.miss': 'Personne à portée',
  'feed.mission': 'Mission réussie : +{n}', 'city.port': 'Port-Mirabelle', 'city.medina': 'Dar Zaytoun', 'city.neon': 'Voltaville', 'city.nord': 'Skarholm', 'city.evening': 'Le soir tombe',
  'goal.sign': 'ARRIVÉE', 'mark.best': 'Ton record', 'city.night': 'Il fait nuit', 'city.morning': 'Le jour se lève', 'end.day': 'Défi du jour', 'end.duel.won': 'Tu gagnes le duel', 'end.duel.lost': '{name} gagne le duel',
  'end.race.won': 'Tu gagnes la course', 'end.race.lost': '{name} gagne la course', 'end.race.sub': 'Tu finis {n}{o} sur {t}.', 
  'end.earned': '+{n} pièces', 'end.combo': 'Combo max x{n}', 'end.bank': 'Tu as {n} pièces', 'end.challenge': 'Défier un ami',
  'defi.title': '{name} te défie', 'defi.anon': 'Un pote te défie', 'defi.goal': 'Fais mieux que {n}',
  'defi.sub': '10 km, même parcours. Tu verras son avance ou son retard pendant la course.', 'defi.go': 'Relever le défi', 'defi.later': 'Plus tard',
  'defi.share': '10 km en {n} à {game}. Tu fais mieux ?', 'defi.copied': 'Lien copié. Envoie-le à ton ami.', 'defi.friend': 'Ton pote', 'defi.name': 'Ton prénom, pour signer le défi',
  'defi.send': 'Envoyer le défi',
  // v4: a 10 km race without lives
  'look.label': 'Ta couleur', 'look.buy': 'Touche encore : {n} pièces', 'look.poor': 'Il te manque {n} pièces', 'look.done': 'Débloquée !', 'look.locked': '{name}, à débloquer, {n} pièces',
  'look.taken': '{name}, déjà prise', 'help.cable': 'Le câble', 'mission.cable1': 'Attrape un câble', 'mission.coin40': 'Ramasse 40 pièces en une course',
  'mission.boat1': 'Cours sur les bateaux', 'mission.near3': 'Frôle 3 voitures en une course', 'mission.clean1': 'Cours 1 km sans tomber', 'mission.crate5': 'Ouvre 5 coffres',
  'mission.finish1': 'Finis les 10 km', 'mission.cable3': 'Attrape 3 câbles en une course', 'mission.race1': 'Cours avec des potes', 'mission.pass1': 'Double un coureur',
  'mission.combo3': 'Monte ton combo à x3', 'mission.power3': 'Utilise 3 pouvoirs', 'mission.coin300': 'Ramasse 300 pièces', 'mission.bus1': 'Cours sur les bus',
  'mission.daily1': 'Joue le défi du jour', 'mission.falls5': 'Finis avec moins de 5 chutes', 'mission.win1': 'Gagne une course', 'mission.clean3': 'Cours 3 km sans tomber, en une course',
  'mission.sabwin1': 'Gagne en saboteur', 'mission.near8': 'Frôle 8 voitures en une course', 'mission.pass10': 'Double 10 fois', 'mission.combo5': 'Monte ton combo à x5',
  'mission.cable15': 'Attrape 15 câbles', 'mission.fast8': 'Finis en moins de 8 minutes', 'hud.of': 'sur 10 km', 'hud.tired': 'Essoufflé', 'hud.ahead': '{n} m devant toi',
  'hud.behind': '{n} m derrière toi', 'hud.best': 'Ton record', 'hud.goal': 'Chutes : {n} sur {g}', 'hud.goal.label': 'Saboteur', 'hud.route': '{n} km parcourus sur 10', 'lane.0': 'à gauche',
  'lane.1': 'au milieu', 'lane.2': 'à droite', 'lane.all': 'partout', 'warn.name.barricade': 'Barrage', 'warn.name.arc': 'Éclair', 'warn.name.smoke': 'Fumée', 'warn.name.oil': 'Huile',
  'warn.name.decouple': 'Wagon lâché', 'feed.pass': 'Tu doubles {who}', 'feed.passed': '{who} te double', 'stage.tram': 'Sur les trams !', 'stage.bus': 'Sur les bus !',
  'stage.train': 'Sur les trains !', 'stage.boat': 'En bateau !', 'sab.aim': 'Fais tomber les coureurs {g} fois', 'sab.count': '{n} sur {g}', 'sab.left': 'Arrivée dans {n} km',
  'sab.falls1': '1 chute', 'sab.falls': '{n} chutes', 'end.stop': 'Course arrêtée', 'end.best': 'Ton record : {n}', 'end.gap': 'À {n} s de ton record', 'end.first': 'Ton premier temps !',
  'end.beat': 'Tu bats {name} de {n} s', 'end.miss': '{name} garde {n} s d’avance', 'end.falls0': 'aucune chute', 'end.falls1': '1 chute', 'end.falls': '{n} chutes',
  'end.saboteur.sub': '{n} chutes sur {g} : objectif atteint.', 'end.runners.sub': '{n} chutes sur {g} : le saboteur a échoué.', 'end.time': 'Ton temps : {n}',
  'end.nobody': 'Personne n’est arrivé.', 'defi.goal.old': 'Finis son parcours',
};

const EN = {
  'load.title': 'All aboard', 'load.fail': 'The game could not load.', 'load.retry': 'Try again',
  'menu.solo': 'Solo', 'menu.solo.sub': '10 km, as fast as you can', 'menu.friends': 'Play with friends', 'menu.friends.sub': '2 to 6, with or without a saboteur',
  'menu.help': 'How to play', 'menu.nomulti': 'Not available in this browser',
  'lang.to': 'FR', 'lang.label': 'Passer en français', 'mute.on': 'Mute sound', 'mute.off': 'Unmute sound', back: 'Back', close: 'Close',
  'help.title': 'How to play', 'help.side': 'Change track', 'help.side.sub': 'Swipe left or right', 'help.up': 'Jump', 'help.up.sub': 'Swipe up',
  'help.down': 'Slide', 'help.down.sub': 'Swipe down', 'help.tap': 'Use your item', 'help.tap.sub': 'Tap the screen or the button',
  'help.keys': 'On a keyboard: arrows to move, space for the item.',
  'help.r1': 'No lives, nobody is knocked out. After a hit you are out of breath: you restart slowly and the others catch up.', 'help.r2': '10 km, five cities, day and night. You run on trams, buses, trains and boats.',
  'help.r3': 'Chests give powers to slow the others down.', 'help.r4': 'The saboteur sets traps. They win if the runners fall often enough before the first one arrives.',
  'lobby.title': 'Play with friends', 'lobby.name': 'Your name', 'lobby.create': 'Create a game', 'lobby.or': 'Got a code?', 'lobby.code': '4-letter code', 'lobby.join': 'Join',
  'lobby.creating': 'Creating the game…', 'lobby.joining': 'Joining the game…', 'lobby.room': 'Game code', 'lobby.invite': 'Invite', 'lobby.players': 'Players', 'lobby.host': 'host', 'lobby.you': 'you',
  'lobby.who': 'Who is the saboteur?', 'lobby.random': 'Random', 'lobby.cpu': 'The computer', 'lobby.sab': 'saboteur', 'lobby.bots': 'Add computer runners', 'lobby.start': 'Start the race',
  'lobby.need': 'You need at least one runner. Invite a friend or add computer runners.', 'lobby.wait': 'The host is about to start the race…', 'lobby.leave': 'Leave',
  'lobby.free': 'Free seat', 'lobby.copied': 'Link copied. Send it to your friends.', 'lobby.share': 'Come and play {game}! Code: {code}',
  'sab.is.random': 'Saboteur picked at random', 'sab.is.cpu': 'The computer is the saboteur', 'sab.is.you': 'You are the saboteur', 'sab.is': '{name} is the saboteur',
  'err.name': 'Enter your name first.', 'err.code': 'The code has 4 letters.', 'err.offline': 'No internet connection.', 'err.server': 'The server is not responding. Try again.', 'err.notfound': 'No game with this code.',
  'err.started': 'The race has already started. Wait for the next one.', 'err.full': 'This game is full.', 'err.expired': 'This game has expired. Create a new one.', 'err.nohost': 'The host is not responding. They must keep the game open.',
  'err.connect': 'Your phones could not connect. Try the same Wi-Fi.', 'err.lost': 'Lost connection to the host.', 'err.create': 'Could not create the game. Try again.', 'err.door': 'Too many people joining at once. Try again.', 'err.many': 'Too many tries. Wait a little and try again.', 'err.unsupported': 'Multiplayer does not work in this browser.',
  'hud.coins': '{n} coins', 'hud.pause': 'Pause', 'hud.pos': '{n}{o} of {t}', 'hud.noitem': 'No item', 'hud.use': 'Use: {item}', 'hud.near': 'Near miss!',
  'hud.watch': 'Watching {name}', 'hud.slow': 'Slow connection…', 'hud.hint': 'Swipe to dodge', 'hud.shield': 'Shield active',
  'item.shield': 'Shield', 'item.turbo': 'Turbo', 'item.jammer': 'Jammer', 'item.flash': 'Dazzle',
  'warn.barricade': 'Jump!', 'warn.arc': 'Change track!', 'warn.smoke': 'Watch closely', 'warn.oil': 'Avoid the puddle!', 'warn.decouple': 'Change track!',
  'big.go': 'Run!', 'big.arrived': 'Terminus!',
  'feed.hurt': '{who} falls', 'feed.hurt.me': 'Ouch! You restart slowly', 'feed.fall': '{who} falls into a gap', 'feed.fall.me': 'Ouch! You restart slowly', 'feed.carhit': '{who} runs into a car', 'feed.carhit.me': 'Ouch, a car! You restart slowly',
  'feed.done': '{who} reaches the terminus', 'feed.done.me': 'You reach the terminus', 'feed.jam': '{who} jams the saboteur', 'feed.jam.me': 'Saboteur jammed for 5 s',
  'feed.flash': '{who} dazzles {to}', 'feed.block': '{who} is saved by a shield', 'feed.block.me': 'Your shield held', 'feed.left': '{who} left the game', 'feed.takeover': 'The computer takes over as saboteur', 'feed.trap': 'The saboteur sets a trap', 
  'sab.title': 'You are the saboteur', 'sab.how': 'Pick a trap, then tap a track', 'sab.energy': 'Energy', 'sab.jam': 'Controls jammed', 'sab.lane': 'Set on track {n}', 'sab.no.poor': 'Not enough energy', 'sab.no.cool': 'This trap is recharging', 'sab.no.close': 'Too close to a runner', 'sab.no.blocked': 'You must leave them a way through', 'sab.no.place': 'It cannot be set here',
  'sab.done': 'arrived', 'sab.map': 'Tracks ahead of the runners',
  'trap.barricade': 'Barricade', 'trap.arc': 'Arc', 'trap.smoke': 'Smoke', 'trap.oil': 'Oil', 'trap.decouple': 'Uncouple', 'trap.aria': '{trap}, cost {n}',
  'pause.title': 'Paused', 'pause.multi': 'The race goes on', 'pause.multi.sub': 'The others are still running. Hurry back!', 'pause.resume': 'Resume', 'pause.quit': 'Quit the game',
  'end.solo': 'You made it!', 'end.record': 'New record', 'end.runners': 'The runners win', 
  'end.saboteur': 'The saboteur wins', 'end.won': 'You win', 'end.lost': 'You lose', 
  'end.arrived': 'arrived', 'end.again': 'Play again', 'end.rematch': 'Rematch', 'end.wait': 'The host can start another race.', 'end.menu': 'Menu', 'end.leave': 'Leave', 'end.ranking': 'Ranking',
  // v3: city, day and night, powers, missions, look
  'menu.solo.best': 'Your best: {n}', 'menu.day': 'Challenge of the day', 'menu.day.sub': 'The same course for everyone', 'menu.day.best': 'Your time: {n}', 
  'menu.missions': 'Missions', 'menu.bank': '{n} coins', 
  'help.cable.sub': 'Jump under the yellow handle and glide above everything. Left or right switches cable. Up, just before the end: big jump.',
  'help.r5': 'Near misses, cables and lines of coins raise your combo, which multiplies your coins.', 
  
  'color.0': 'Orange', 'color.1': 'Green', 'color.2': 'White', 'color.3': 'Red', 'color.4': 'Blue', 'color.5': 'Purple', 'color.6': 'Yellow', 'color.7': 'Pink',
  'color.8': 'Turquoise', 'color.9': 'Black', 'color.10': 'Gold', 'color.11': 'Neon lime', 
  
  
  
  'lobby.none': 'Nobody (duel)', 'plan.alone': 'You need one more friend: send them the code.',
  'plan.cpu1': 'You alone against the computer saboteur.', 'plan.duel': 'You against {a}, no saboteur.', 'plan.race': 'A race for {n}, no saboteur.',
  'plan.cpu': '{n} of you run, the computer sabotages.', 'plan.you1': 'You sabotage, {a} runs.', 'plan.you': 'You sabotage, the {n} others run.', 'plan.they1': '{a} sabotages, you run.',
  'plan.they': '{a} sabotages, the {n} others run.', 'plan.random2': 'You and {a}: chance decides who runs and who sabotages.', 'plan.random': 'Chance picks the saboteur, the {n} others run.',
  'plan.bots': 'Computer runners fill up the race.', 'plan.solobots': 'You against computer runners, no saboteur.', 'plan.random1': 'You sabotage the computer runners.', 'hud.combo': 'Combo x{n}',
  'hud.cable': 'Jump to grab the cable!', 'hud.zip': 'At the end of the cable, swipe up: big jump!', 'hud.rival': '{name}: {n} m', 'hud.rival.beat': 'You beat {name}!',
  'hud.km': '{n} km', 'hud.glue': 'Sticky shoes', 'hud.paint': 'Splashed', 'item.glue': 'Glue', 'item.paint': 'Paint', 'item.swap': 'Swap', 'feed.flash.me': 'You dazzle {to}',
  'feed.flash.to': '{who} dazzles you', 'feed.glue': '{who} glues {to}', 'feed.glue.me': 'You glue {to}', 'feed.glue.to': '{who} glues your shoes', 'feed.paint': '{who} splashes {to}',
  'feed.paint.me': 'You splash {to}', 'feed.paint.to': '{who} splashes you', 'feed.swap': '{who} swaps places with {to}', 'feed.swap.me': 'You take the place of {to}',
  'feed.swap.to': '{who} takes your place', 'feed.miss': 'Nobody in range', 'feed.mission': 'Mission complete: +{n}', 'city.port': 'Port-Mirabelle', 'city.medina': 'Dar Zaytoun',
  'city.neon': 'Voltaville', 'city.nord': 'Skarholm', 'city.evening': 'Evening is falling', 'goal.sign': 'FINISH', 'mark.best': 'Your best', 'city.night': 'Night has come', 'city.morning': 'The sun is rising', 'end.day': 'Challenge of the day',
  'end.duel.won': 'You win the duel', 'end.duel.lost': '{name} wins the duel', 'end.race.won': 'You win the race', 'end.race.lost': '{name} wins the race', 'end.race.sub': 'You finish {n}{o} of {t}.',
  'end.earned': '+{n} coins', 'end.combo': 'Best combo x{n}', 'end.bank': 'You have {n} coins',
  'end.challenge': 'Challenge a friend', 'defi.title': '{name} challenges you',
  'defi.anon': 'A friend challenges you', 'defi.goal': 'Beat {n}', 'defi.sub': '10 km, same course. You will see how far ahead or behind they are while you run.', 'defi.go': 'Take the challenge', 'defi.later': 'Later',
  'defi.share': '10 km in {n} in {game}. Can you beat that?', 'defi.copied': 'Link copied. Send it to your friend.', 'defi.friend': 'Your friend', 'defi.name': 'Your name, to sign the challenge',
  'defi.send': 'Send the challenge',
  // v4: a 10 km race without lives
  'look.label': 'Your colour', 'look.buy': 'Tap again: {n} coins', 'look.poor': 'You need {n} more coins', 'look.done': 'Unlocked!', 'look.locked': '{name}, locked, {n} coins',
  'look.taken': '{name}, already taken', 'help.cable': 'The cable', 'mission.cable1': 'Grab a cable', 'mission.coin40': 'Collect 40 coins in one run', 'mission.boat1': 'Run on the boats',
  'mission.near3': 'Narrowly miss 3 cars in one run', 'mission.clean1': 'Run 1 km without falling', 'mission.crate5': 'Open 5 chests', 'mission.finish1': 'Finish the 10 km',
  'mission.cable3': 'Grab 3 cables in one run', 'mission.race1': 'Run with friends', 'mission.pass1': 'Overtake a runner', 'mission.combo3': 'Reach a x3 combo',
  'mission.power3': 'Use 3 powers', 'mission.coin300': 'Collect 300 coins', 'mission.bus1': 'Run on the buses', 'mission.daily1': 'Play the challenge of the day',
  'mission.falls5': 'Finish with fewer than 5 falls', 'mission.win1': 'Win a race', 'mission.clean3': 'Run 3 km without falling, in one run', 'mission.sabwin1': 'Win as the saboteur',
  'mission.near8': 'Narrowly miss 8 cars in one run', 'mission.pass10': 'Overtake 10 times', 'mission.combo5': 'Reach a x5 combo', 'mission.cable15': 'Grab 15 cables',
  'mission.fast8': 'Finish in under 8 minutes', 'hud.of': 'of 10 km', 'hud.tired': 'Out of breath', 'hud.ahead': '{n} m ahead of you', 'hud.behind': '{n} m behind you',
  'hud.best': 'Your best', 'hud.goal': 'Falls: {n} of {g}', 'hud.goal.label': 'Saboteur', 'hud.route': '{n} km done out of 10', 'lane.0': 'on the left', 'lane.1': 'in the middle',
  'lane.2': 'on the right', 'lane.all': 'everywhere', 'warn.name.barricade': 'Barricade', 'warn.name.arc': 'Lightning', 'warn.name.smoke': 'Smoke', 'warn.name.oil': 'Oil',
  'warn.name.decouple': 'Loose wagon', 'feed.pass': 'You overtake {who}', 'feed.passed': '{who} overtakes you', 'stage.tram': 'On the trams!', 'stage.bus': 'On the buses!',
  'stage.train': 'On the trains!', 'stage.boat': 'On the boats!', 'sab.aim': 'Make the runners fall {g} times', 'sab.count': '{n} of {g}', 'sab.left': 'Finish in {n} km',
  'sab.falls1': '1 fall', 'sab.falls': '{n} falls', 'end.stop': 'Run stopped', 'end.best': 'Your best: {n}', 'end.gap': '{n} s off your best', 'end.first': 'Your first time!',
  'end.beat': 'You beat {name} by {n} s', 'end.miss': '{name} is still {n} s ahead', 'end.falls0': 'no falls', 'end.falls1': '1 fall', 'end.falls': '{n} falls',
  'end.saboteur.sub': '{n} falls out of {g}: goal reached.', 'end.runners.sub': '{n} falls out of {g}: the saboteur failed.', 'end.time': 'Your time: {n}', 'end.nobody': 'Nobody arrived.',
  'defi.goal.old': 'Finish their course',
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
