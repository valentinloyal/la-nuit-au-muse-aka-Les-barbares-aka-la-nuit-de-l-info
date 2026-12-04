# API du casino

Les lectures publiques des jeux sont accessibles sans compte. Les autres routes attendent le JWT Supabase de l’utilisateur dans l’en-tête `Authorization: Bearer <access_token>`. L’API utilise l’identité authentifiée pour identifier le propriétaire.

| Méthode et route | Accès et comportement |
| --- | --- |
| `GET /api/casino/games` | Catalogue public des neuf jeux |
| `GET /api/casino/games/{game}` | Règles, catégorie et mode de jeu publics |
| `POST /api/casino/games/{game}/play` | Résout une partie instantanée |
| `POST /api/casino/games/{game}/start` | Ouvre une partie avec état |
| `GET /api/casino/games/{game}/active` | Partie avec état du compte en cours, sinon `null` |
| `GET /api/casino/sessions/{id}` | Partie du compte et résultat publié |
| `POST /api/casino/sessions/{id}/action` | Effectue une action manuelle |
| `GET /api/casino/history` | Historique du compte, trié du plus récent au plus ancien |
| `GET /api/wallet` | Solde |
| `GET /api/wallet/transactions` | Historique des débits et des crédits |
| `POST /api/activity/start` | Ouvre ou reprend le flux de présence |
| `POST /api/activity/heartbeat` | Enregistre le signal suivant |
| `POST /api/activity/stop` | Termine le flux et conserve son reliquat |

Les anciennes URL `/api/wallet/activity/{start,heartbeat,stop}` restent utilisables. Les historiques acceptent `limit` de 1 à 100 et le `cursor` renvoyé dans `next_cursor`. L’historique du casino peut être filtré avec `game`.

L’ouverture exige un `operation_id` UUID stable pour la mise, un entier `stake` et le champ facultatif `options`. En cas de réponse perdue, renvoie la même opération avec les mêmes paramètres.

| Jeu | Exemple d’options |
| --- | --- |
| Dice | `{"side":"under","threshold":51}` ou `side:"over"`. Seuil de 2 à 99 |
| Coin Flip | `{"side":"pile"}` ou `side:"face"` |
| Roulette | `{"bet":"number","number":32}` ou un pari `red`, `black`, `even` ou `odd` sans numéro |
| Pierre, feuille, ciseaux | `{"choice":"pierre"}`, `"feuille"` ou `"ciseaux"` |
| Plinko | `{"balls":3}` pour trois billes, de 1 à 10. Sans option, une bille. La mise totale doit être divisible par le nombre de billes. |
| Crash, Slots, Blackjack et Craps | `{}` |

Une action contient `operation_id` et `action`. Les actions sont `cashout` pour Crash, `hit` et `stand` pour Blackjack et `roll` pour Craps. L’identifiant d’opération est propre à l’action. Une répétition légitime renvoie le résultat enregistré. Le résultat public contient notamment la mise, le retour brut, l’état, la version et les données de l’animation. En cours de Crash, seul le multiplicateur courant est publié. Au Blackjack, seules les cartes révélées sont transmises.

Le corps de `start` contient `session_id` et `page: "site"`. Le heartbeat contient `session_id` et `sequence`, initialement 1. Le client augmente la séquence après un accusé de réception valide. `stop` n’a besoin que de `session_id`. La réponse contient notamment `active`, `seconds_to_reward`, `heartbeat_interval_seconds` et `rewarded_minutes`.

Les réponses d’erreur fournissent `detail`. Les principaux codes sont `400` pour une action incompatible avec ce jeu, `401` pour une session invalide, `404` pour une partie indisponible au compte, `409` pour un conflit d’état, de solde ou d’idempotence, `422` pour des paramètres invalides, `429` pour un débit de requêtes trop rapide et `503` lorsque les services de données ou d’authentification sont indisponibles.
