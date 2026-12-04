# La Nuit au Musée

Projet réalisé pour la Nuit de l’Info. Le frontend utilise React, TypeScript, Vite et Tailwind CSS. L’API utilise FastAPI et accède à Supabase.

## Prérequis

- Node.js 22.12+ ou une version LTS plus récente, avec npm
- Python 3.11+ avec `venv`
- L’accès au projet Supabase de l’équipe pour les fonctionnalités qui utilisent la base

## Démarrage local

Depuis la racine du dépôt, lance l’API dans un premier terminal.

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp -n .env.example .env
python -m uvicorn main:app --reload
```

Dans un deuxième terminal, également depuis la racine du dépôt, lance le frontend.

```bash
cd frontend
npm ci
cp -n .env.example .env
npm run dev
```

Ouvre [le site](http://localhost:5173) et clique sur **Tester l’API**. Le résultat attendu est `API : ok`. La [documentation interactive de l’API](http://127.0.0.1:8000/docs) permet aussi d’appeler les routes directement.

Le test de démarrage fonctionne sans identifiants Supabase. Pour utiliser la base, renseigne le fichier `backend/.env` comme indiqué dans le guide du backend.

- [Frontend](frontend/README.md)
- [Backend et configuration Supabase](backend/README.md)
- [Guide de contribution](CONTRIBUTING.md)

Les fichiers `.env.example` servent de modèles à versionner. Garde les fichiers `.env` et leurs valeurs locales hors de Git.

## Tests, couverture et build

Depuis la racine du dépôt, lance le bloc de chaque service dans un terminal.

```bash
cd frontend
npm ci
npm run test:coverage
npm run lint
npm run build
```

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt -r requirements-test.txt
python -m pytest --cov --cov-branch --cov-report=term-missing --cov-report=xml:coverage.xml --cov-fail-under=80
```

Les suites par défaut tournent sans serveur ni identifiants Supabase. Elles couvrent le démarrage, les comptes, le portefeuille, la présence et les neuf jeux. Les tests PostgreSQL optionnels sont décrits dans le [guide du backend](backend/README.md). Les rapports locaux `frontend/coverage/lcov.info` et `backend/coverage.xml` sont ignorés par Git.

## Casino virtuel

La page `/casino` donne accès à neuf jeux solo en tepicoins. [Règles et démarrage](docs/CASINO.md)

## Caisses et collection

La page `/cases` présente trois caisses à ouvrir avec les tepicoins du portefeuille. Chaque ouverture révèle un événement du catalogue Supabase. **Ma collection** et **Historique des ouvertures** sont accessibles depuis le compte. Le déploiement nécessite les deux migrations de collection sur une instance contenant déjà `public.events`. [Règles, migrations et tests](docs/CASE_OPENING.md) · [Contrat API](docs/CASE_OPENING_API.md) · [Licences graphiques](docs/ASSET_LICENSES.md)

## Agora du futur

La page `/agora`, accessible par le bouton **Agora** de la barre du haut, permet de proposer les événements de l’année suivante (2047 pour commencer) et de miser des tepicoins dessus. Chaque lundi, les deux propositions les plus soutenues de chaque thème sont retenues et l’année suivante s’ouvre. Les tepicoins misés sont perdus. Le déploiement nécessite la migration `supabase/migrations/20261204120000_predictions.sql`. [Règles](DOCS.md)

## Déploiement avec Docker

Le fichier `docker-compose.yml` lance deux conteneurs.

| Conteneur | Rôle | Port | Réseaux |
| --- | --- | --- | --- |
| `nuit-de-l-info-val-front` | nginx sert le frontend compilé et relaie `/api/` vers l’API | `8080` | `internal`, `proxy` |
| `nuit-de-l-info-val-api` | API FastAPI | `8000` | `internal` uniquement |

Seul le frontend rejoint le réseau externe `proxy`. Le reverse proxy pointe vers `nuit-de-l-info-val-front:8080` pour le domaine `la-nuit-au-musée.jfra.eu`. Le conteneur de l’API monte `/data/nuit-de-l-info-val` sur `/database`. Les fichiers d’une base locale vont dans ce dossier.

Sur le serveur, depuis la racine du dépôt :

```bash
sudo mkdir -p /data/nuit-de-l-info-val
sudo chown 10001:10001 /data/nuit-de-l-info-val
cp -n backend/.env.example backend/.env
docker compose up -d --build
docker compose ps
```

L’API tourne avec l’utilisateur `10001`, d’où le `chown` du dossier de données. Le fichier `backend/.env` est facultatif tant qu’aucune route n’utilise Supabase.

Pour tester en local, crée le réseau une fois avec `docker network create proxy` et choisis un dossier de données avec la variable `DATA_DIR`, par exemple `DATA_DIR=./data docker compose up -d --build`. Le conteneur n’expose aucun port sur l’hôte. Vérifie le site avec `docker compose exec front wget -qO- http://127.0.0.1:8080/api/health`. La réponse attendue est `{"status":"ok"}`.

## Défi Toyota « Développez façon TPS »

### Détection et rapports

L’exécution locale de `tests.py` dans l’image Quality Factory utilisée par le workflow Toyota `@v1` a détecté les deux services. GitHub Actions et l’import des couvertures dans SonarCloud restent à vérifier au premier scan. [Workflow réutilisable Toyota](https://github.com/Haingue/nuitdelinfo2026/blob/v1/.github/workflows/quality.yml)

| Service | Détection depuis la racine | Commande lancée dans le service | Rapport lu par le scan |
| --- | --- | --- | --- |
| Frontend | `frontend/package.json` contient le script `test` | `npm ci`, puis `npm test -- --coverage --coverage.provider=v8 --coverage.reporter=lcov --coverage.reportOnFailure --coverage.reportsDirectory=…` | `coverage-artifacts/node/**/lcov.info` |
| Backend | `backend/tests/test_*.py` et marqueur `backend/requirements.txt` | Installation des `requirements*.txt`, puis `python3 -m pytest -q --cov --cov-report=xml:…/coverage.xml` | `coverage-artifacts/python/**/coverage.xml` |

### Premier scan sur GitHub

1. Importe le dépôt public dans SonarCloud comme un projet lié au dépôt GitHub. Choisis l’analyse par CI dans **Administration → Analysis Method**. Ajoute le token de l’équipe comme secret GitHub `SONAR_TOKEN` dans **Settings → Secrets and variables → Actions**. [Procédure d’inscription Toyota](https://github.com/Haingue/nuitdelinfo2026#-comment-participer)
2. Copie tel quel le YAML fourni dans l’issue d’inscription vers `.github/workflows/appeler-tps-challenge.yml`, puis publie-le avec ces changements sur `main`. [Générateur du fichier d’appel](https://github.com/Haingue/nuitdelinfo2026/blob/v1/.github/workflows/inscription.yml)
3. Dans **Actions**, ouvre la première exécution Toyota. Vérifie la conformité, les deux suites détectées et l’artefact `coverage-reports` qui doit contenir `lcov.info` et `coverage.xml`. Dans le journal du scan, vérifie que les deux rapports sont lus et que leurs chemins de sources sont résolus. Sur SonarCloud, ouvre le résultat de `main` et vérifie le Quality Gate ainsi que la couverture des fichiers des deux services.

### Protection de `main`

Le fichier d’appel généré s’exécute sur un push de `main` ou sur déclenchement manuel. Dans l’image vérifiée, le code de sortie de `sonar.py` dépend du résultat du scanner. Le résultat du Quality Gate est journalisé séparément et un scan réussi peut donc laisser le job vert avec un gate rouge. [Script Sonar de l’image vérifiée](https://github.com/Haingue/nuitdelinfo2026/blob/58c41caac5ddb670f5406758241da9e24a8191cb/quality_factory/sonar.py)

1. Configure l’analyse SonarCloud des PR dans un workflow distinct déclenché sur `pull_request` vers `main`. Génère les deux rapports avec les commandes ci-dessus. Pour le scan à la racine du dépôt, utilise le même projet SonarCloud et renseigne `sonar.javascript.lcov.reportPaths=frontend/coverage/lcov.info` et `sonar.python.coverage.reportPaths=backend/coverage.xml`. Vérifie dans **Checks** sur une PR de test que le statut publié par l’app SonarCloud reflète le Quality Gate de cette PR. [Intégration SonarCloud avec GitHub](https://docs.sonarsource.com/sonarqube-cloud/managing-your-projects/administering-your-projects/devops-platform-integration/github)
2. Dans **Settings → Rules → Rulesets**, crée ou mets à jour une règle active pour `main`. Active **Require a pull request before merging** et **Require status checks to pass**. Sélectionne le nom exact du contrôle Quality Gate observé sur la PR et choisis l’app SonarCloud comme source si GitHub le propose. Configure la règle sans dérogation pour les merges habituels. [Règles de protection GitHub](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository)
3. Sur une PR de test, vérifie que GitHub bloque la fusion tant que le contrôle du dernier commit est en attente ou en échec. [Contrôles obligatoires GitHub](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks)

## Pages et informations du projet

Le footer donne accès à l’équipe, aux défis, aux crédits et aux pages d’information. Les informations éditoriales sont modifiables dans les fichiers JSON de `frontend/src/data/`.

| Fichier | Mise à jour |
| --- | --- |
| `team.json` | Renseigne `firstName`, `lastName` et `role`. Ajoute ou supprime des objets dans `members` en utilisant un `id` unique. Le compteur et la grille suivent le tableau. |
| `challenges.json` | Modifie le nom, l’organisateur, le descriptif, la solution et les fonctionnalités vérifiées. Renseigne `officialUrl`, `repositoryUrl` et `demoUrl` si la destination existe. Les statuts possibles sont `not_started`, `in_progress` et `completed`. |
| `site.json` | Configure `links.github` avec l’URL publique du dépôt et `links.contactEmail` avec l’adresse de contact autorisée à la publication. Le champ `version` est facultatif. |

Pour ajouter un portrait, dépose le fichier dans `frontend/public/images/team/` et renseigne `avatar` avec un chemin comme `/images/team/member-01.webp`. `groupPhoto` accepte le même format. Pour un défi, dépose l’image dans `frontend/public/images/challenges/` et renseigne `logo` ou `banner`. Les URL HTTP(S) sont aussi acceptées. Laisse les champs d’image vides si aucune illustration n’est disponible.

Les champs `socials.github`, `socials.linkedin` et `socials.website` acceptent des URL HTTP(S). Renseigne `socials.email` avec l’adresse seule. Laisse un champ vide pour masquer son bouton.

Complète et valide `site.json → legal` avant publication des notices définitives. Les champs couvrent l’éditeur, la direction de publication, l’hébergeur, le responsable du traitement, les bases du traitement, les destinataires, les éventuels transferts, la conservation et l’exercice des droits. Vérifie également l’adresse publique de contact et l’état de l’audit d’accessibilité. [Exemples de notices de la CNIL](https://www.cnil.fr/fr/passer-laction/rgpd-exemples-de-mentions-dinformation)

La page `/cookies` décrit le stockage utilisé par l’application et permet d’activer ou de désactiver le chargement de Google Fonts. Les polices locales du navigateur sont utilisées par défaut. La page `/credits` charge les références historiques via `GET /api/events/sources` depuis le catalogue Supabase existant.
