# API des caisses et de la collection

Toutes les routes privées demandent `Authorization: Bearer <access_token>`. Les routes publiques acceptent ce même en-tête pour personnaliser les chances et la progression. Les réponses de consultation portent `Cache-Control: private, no-store`.

| Méthode | Route | Accès et réponse |
| --- | --- | --- |
| GET | `/api/cases` | Public. Caisses actives et probabilités effectives. |
| GET | `/api/cases/{case_id}` | Public. Métadonnées, prix, progression, probabilités et `quote`. |
| GET | `/api/cases/{case_id}/contents` | Public. Événements associés à une caisse active et informations d’obtention pour le compte connecté. |
| GET | `/api/cases/{case_id}/odds` | Public. Progression, chances par rareté et `quote`. Chaque probabilité est comprise entre 0 et 1. |
| POST | `/api/cases/{case_id}/open` | Privé. Résultat définitif, prix payé, nouveau solde et progression après l’ouverture. |
| GET | `/api/cases/openings` | Privé. Historique paginé et liste des caisses déjà ouvertes par ce compte. |
| GET | `/api/cases/openings/{opening_id}` | Privé. Instantané de l’ouverture au moment du tirage. |
| GET | `/api/collection` | Privé. Inventaire paginé. |
| GET | `/api/collection/stats` | Privé. Totaux, répartitions, événements historiques, projections et trois dernières acquisitions. |
| GET | `/api/collection/{event_id}` | Privé. Fiche obtenue et provenance. |

Les listes paginées renvoient `items` et `total`. `page` commence à 1 et `limit` vaut 24 par défaut, avec un maximum de 100. L’historique accepte `case_id`, `rarity` et `sort=newest|oldest`. Son champ `cases` contient les identifiants et noms issus de l’historique personnel, y compris les caisses désactivées depuis une ouverture.

L’inventaire accepte `category`, `rarity`, `year`, `year_from`, `year_to`, `is_future`, `search`, `catalogue` et `owned`. Les valeurs de `sort` sont `obtained_desc`, `obtained_asc`, `year_asc`, `year_desc`, `rarity_asc`, `rarity_desc` et `title`. Utilise `catalogue=true` pour voir les événements disponibles et obtenus. `owned=false` permet alors d’afficher uniquement ceux à découvrir.

## Ouvrir ou reprendre une caisse

Lis la fiche ou les chances avec le JWT courant. Après confirmation du prix par l’utilisateur, transmets la valeur `quote` entre guillemets dans `If-Match`. Le corps contient uniquement un UUID d’idempotence choisi pour cette tentative.

```http
POST /api/cases/discovery/open
Authorization: Bearer <access_token>
Content-Type: application/json
If-Match: "<quote lue depuis l’API>"

{"idempotency_key":"2e019dc9-8edc-4860-9c4a-397dced7d26c"}
```

Le serveur vérifie le prix, les poids, le contenu accessible et l’état de la collection dans la transaction avant de tirer. En cas de coupure, rejoue la même route avec le même UUID et le même `If-Match`. Une ouverture déjà enregistrée renvoie le résultat initial, y compris le solde de l’époque. La route du portefeuille donne le solde courant.

| HTTP | Codes principaux | Comportement |
| --- | --- | --- |
| 401 | `invalid_access_token` | Ouvrir une nouvelle session. |
| 404 | `case_not_found`, `opening_not_found`, `collected_event_not_found` | La ressource est introuvable pour ce compte. |
| 409 | `case_quote_changed` | Recharger les conditions et demander une nouvelle confirmation. |
| 409 | `case_inactive`, `case_complete`, `insufficient_balance` | L’ouverture est refusée et aucun débit n’est appliqué. |
| 409 | `transaction_conflict` | Rejouer la demande avec la même clé. |
| 409 | `idempotency_conflict` | La clé est déjà associée à une autre caisse. |
| 422 | Validation du corps, des paramètres ou de `If-Match` | Corriger la requête. |
| 503 | `case_schema_unavailable` | Vérifier les migrations des caisses sur le projet utilisé par le backend. |
| 503 | `invalid_case_configuration`, `database_unavailable`, `auth_unavailable` | Réessayer lorsque le service répond. Pour une ouverture dont l’état est incertain, réutiliser la clé. |
