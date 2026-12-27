# Visa Alerte

Extension Chrome gratuite et personnelle : elle recharge ta page de créneaux TLScontact toutes les 5 minutes et t'alerte (téléphone, notification sur l'ordinateur, sonnerie) dès qu'un créneau apparaît.

## Installation (ordinateur, Chrome, Edge ou Brave)

1. Décompresse `visa-alerte.zip` dans un dossier que tu gardes.
2. Ouvre `chrome://extensions`, active **Mode développeur**, clique **Charger l'extension non empaquetée** et choisis le dossier.
3. Sur ton téléphone, installe l'appli **ntfy** (App Store / Google Play), appuie sur **+** et abonne-toi au nom affiché dans l'extension. Autorise les notifications.
4. Dans l'extension, clique **Tester l'alerte** : le téléphone doit sonner.

## Utilisation

1. Connecte-toi à TLScontact avec ton dossier (court séjour / tourisme, première demande) et va jusqu'à la page où s'affichent les créneaux.
2. Clique sur l'extension, puis **Surveiller cette page**.
3. Au premier contrôle, compare la phrase « lu sur la page » avec ce que tu vois.
4. Laisse l'onglet ouvert et l'ordinateur allumé, sans mise en veille.

## Limites

- Les créneaux affichés sont ceux de ton dossier : c'est lui qui fixe le type de visa, pas l'extension.
- Seul le mois affiché dans l'onglet est surveillé.
- Un créneau peut apparaître et partir entre deux vérifications.
- Session expirée ou captcha : l'extension se met en pause et te prévient. Elle ne contourne rien, ne stocke pas ton mot de passe et ne réserve pas à ta place.
- TLScontact peut limiter ou bloquer un compte qui recharge trop souvent : l'intervalle minimum est donc de 5 minutes. Le risque n'est pas nul.
- Le nom ntfy sert de clé : ne le partage pas. Les alertes ne contiennent pas ton numéro de dossier.

## Test

`node visa-alerte/test/run.cjs` (faux site TLS local, Playwright et openssl requis).
