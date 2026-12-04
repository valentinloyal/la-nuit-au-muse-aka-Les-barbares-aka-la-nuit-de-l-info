# Backend de La Nuit au Musée

## Démarrer l’API

Depuis `backend/`, crée un environnement Python et installe FastAPI, le client Python de Supabase et les autres dépendances verrouillées. L’image du projet utilise Python 3.13.

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp -n .env.example .env
python -m uvicorn main:app --reload
```

Sous Ubuntu, installe `python3-venv` si la création de l’environnement échoue. Vérifie le démarrage avec `curl -fsS http://127.0.0.1:8000/api/health`. La réponse attendue est `{"status":"ok"}`. La route fonctionne sans compte Supabase. [Documentation interactive locale](http://127.0.0.1:8000/docs)

## Configurer Supabase

Renseigne `backend/.env` à partir de `.env.example`. Les variables du processus priment sur le fichier.

| Variable | Usage |
| --- | --- |
| `SUPABASE_URL` | URL du projet, par exemple `http://127.0.0.1:54321` pour Supabase local. |
| `SUPABASE_PUBLISHABLE_KEY` | Clé publiable du client qui vérifie les JWT auprès de Supabase Auth. `SUPABASE_ANON_KEY` est également acceptée. |
| `SUPABASE_SECRET_KEY` | Clé secrète du client FastAPI qui accède aux tables et RPC. `SUPABASE_SERVICE_ROLE_KEY` est également acceptée. Garde cette clé exclusivement dans l’environnement backend. |
| `SUPABASE_AUTH_ISSUER` | Facultatif. Émetteur exact des JWT si le projet utilise une valeur différente de `SUPABASE_URL/auth/v1`. |
| `FRONTEND_ORIGINS` | Origines frontend explicites séparées par des virgules. Valeurs locales par défaut dans `.env.example`. |
| `ACTIVITY_MAX_GAP_SECONDS` | Intervalle maximal validé entre deux heartbeats. Valeur par défaut 30, plage de 15 à 120 secondes. |

### Appliquer les migrations en local

Depuis la racine du dépôt, utilise Supabase CLI v3 avec Docker. Les migrations des caisses exigent une instance dont le schéma et le catalogue `public.events` sont déjà présents. Pour une installation de développement vide, prépare d’abord cette instance avec une copie autorisée du catalogue. Exécute `supabase init` si le projet local n’a pas encore de fichier `supabase/config.jsonc` ou `supabase/config.toml`.

```bash
supabase init
supabase start
supabase db push --dry-run
supabase db push
```

`supabase start` applique déjà les migrations lors de la création de la base locale. `supabase db push` applique les migrations en attente sur une instance locale existante. Les migrations installent le trigger d’inscription et complètent les profils et portefeuilles manquants sans écraser les données existantes. [Guide des migrations Supabase](https://supabase.com/docs/guides/local-development/database-migrations)

### Étapes manuelles pour le projet de l’équipe

1. Vérifie les migrations déjà appliquées et les noms de tables existants. Une fois l’application autorisée, lie la CLI au projet voulu avec `supabase link --project-ref <identifiant>`, vérifie la liste avec `supabase db push --dry-run --remote`, puis applique avec `supabase db push --remote`.
2. Dans **Authentication → URL Configuration**, indique l’URL du site et autorise les URL exactes de retour du frontend. Pour Vite, ajoute par exemple `http://localhost:5173/` et `http://127.0.0.1:5173/` si les deux adresses sont utilisées. Active la confirmation d’adresse e-mail et configure l’envoi des messages selon l’environnement. [Configuration des redirections Supabase](https://supabase.com/docs/guides/auth/redirect-urls)
3. Configure les variables du backend et les variables publiques de React. Inscris un compte de test, confirme son e-mail, vérifie le pseudo, le solde initial à zéro et l’historique vide.

Sur un projet créé avec le schéma initial du musée, les migrations complètent les tables existantes. Elles préservent les comptes, les soldes et l’historique, puis installent les RPC de règlement et de présence. Utilise le dry run pour examiner les migrations encore à appliquer.

## Comptes et portefeuille

Les requêtes privées utilisent `Authorization: Bearer <access_token>`. Le SDK Supabase vérifie la signature avec les clés publiques JWKS ou auprès de GoTrue pour les jetons historiques HS256. L’API contrôle l’émetteur, l’audience, le sujet et l’état de la session auprès de GoTrue. L’API répond `401 invalid_access_token` si le jeton manque ou échoue à la vérification, et `503 auth_unavailable` lorsque Supabase Auth est indisponible.

| Méthode et route | Résultat |
| --- | --- |
| `GET /api/users/me` | Identifiant, e-mail privé, pseudo, avatar et `wallet.balance` du compte connecté. |
| `PATCH /api/users/me` | Modifie `username` et/ou `avatar_url`. Une valeur `null` efface le champ. |
| `GET /api/users/{id}` | Profil public limité à `id`, `username` et `avatar_url`. Renvoie `404 profile_not_found` si le profil est absent. |
| `GET /api/wallet` | Solde du compte connecté. |
| `GET /api/wallet/transactions` | Historique du compte connecté avec `items` et `next_cursor`. |

Le pseudo est converti en minuscules et doit compter 3 à 24 caractères parmi `a-z`, `0-9`, `_` et `-`. Un pseudo pris renvoie `409 username_taken`. L’avatar est une URL HTTP(S) facultative. L’historique est trié par date décroissante puis par identifiant décroissant. `limit` vaut 25 par défaut et accepte 1 à 100. Renvoie `next_cursor` en paramètre `cursor` pour continuer la lecture. Si le projet personnalise la limite de lignes de sa Data API, conserve un minimum de 101 pour détecter la page suivante.

```bash
API=http://127.0.0.1:8000/api
TOKEN=jeton_acces_fictif_a_remplacer

curl -H "Authorization: Bearer $TOKEN" "$API/users/me"
curl -X PATCH "$API/users/me" -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"username":"Gardien_01"}'
curl "$API/users/bb271944-21a4-4a43-9921-744ecb6ab739"
curl -H "Authorization: Bearer $TOKEN" "$API/wallet"
curl -H "Authorization: Bearer $TOKEN" "$API/wallet/transactions?limit=10"
```

`WalletService` fournit `get_balance`, `get_transactions`, `credit` et `debit` aux services internes. Les deux mutations exigent un entier strictement positif, un motif pris en charge et une clé d’idempotence. Une répétition avec les mêmes paramètres rejoue le résultat initial. Un changement de paramètres avec la même clé renvoie `idempotency_conflict`. Un débit refusé pour solde insuffisant renvoie `insufficient_balance`. La RPC des caisses utilise la même écriture comptable pour enregistrer son débit, le résultat et l’événement dans une transaction unique. [Contrat API des caisses](../docs/CASE_OPENING_API.md)

## Récompense d’activité

Le frontend ouvre une session `page: "site"` après authentification et envoie un heartbeat toutes les 15 secondes par défaut. Les secondes validées sont cumulées sur l’ensemble des pages du site. Le serveur crédite automatiquement 10 tepicoins par minute validée et conserve le reliquat. Les anciennes routes `/api/wallet/activity/*` restent compatibles. [Contrat de présence et API du casino](../docs/CASINO_API.md)

## Casino

La migration `20261204100000_global_activity.sql` étend les récompenses au site entier. La migration `20261204101000_casino.sql` installe les parties, les actions et les RPC de règlement. [Règles, probabilités et vérifications](../docs/CASINO.md)

## Intégration React

Renseigne `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` dans `frontend/.env`. `VITE_SUPABASE_ANON_KEY` est aussi acceptée en développement. Avec Docker Compose, transmets les deux variables publiques au processus de build ou via le `.env` de la racine. Vite intègre ces valeurs au bundle lors du build. `VITE_API_URL` vaut normalement `/api`, relayé par le proxy Vite ou Nginx.

React utilise directement `@supabase/supabase-js` pour l’inscription, la connexion, la confirmation, le renouvellement des jetons et la réinitialisation du mot de passe. Le panneau compte transmet le JWT courant à FastAPI pour récupérer le profil et l’historique, puis enregistrer le pseudo.

## Tests et couverture

Depuis `backend/`, dans l’environnement virtuel local.

```bash
python -m pip install -r requirements.txt -r requirements-test.txt
python -m pytest --cov --cov-branch --cov-report=term-missing --cov-report=xml:coverage.xml --cov-fail-under=80
```

Les tests HTTP utilisent un transport simulé. Pour vérifier réellement les migrations, les droits PostgreSQL, les écritures concurrentes et les heartbeats, lance un conteneur PostgreSQL jetable et isolé. Utilise un conteneur vide pour chaque exécution.

```bash
docker run --rm -d --name museum-wallet-pg-test --network none \
  -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine
until docker exec museum-wallet-pg-test pg_isready -h 127.0.0.1 -U postgres; do sleep 1; done
TEST_POSTGRES_CONTAINER=museum-wallet-pg-test \
  python -m pytest --cov --cov-branch --cov-report=term-missing --cov-report=xml:coverage.xml --cov-fail-under=80
docker stop museum-wallet-pg-test
```

Les rapports locaux sont écrits dans `backend/coverage.xml` et, avec `npm run test:coverage` depuis `frontend/`, dans `frontend/coverage/lcov.info`. Le runner Toyota génère les mêmes formats sous `coverage-artifacts/python/**/coverage.xml` et `coverage-artifacts/node/**/lcov.info` pour son scan SonarCloud.
