# Contribuer à La Nuit au Musée

Ce document décrit **comment on travaille sur ce dépôt** pendant la Nuit de l’Info. Il s’applique aux changements de code, de documentation et de CI.

> Règle du scout. *Laisse le code plus propre que tu ne l’as trouvé.* Fais des changements ciblés et ouvre une issue quand tu repères un bug.

---

## 1. Organisation du dépôt

```text
.
├── .github/              # Workflows GitHub Actions et modèles de PR et d’issue
├── backend/              # API FastAPI, intégration Supabase et tests pytest
├── frontend/             # React, TypeScript, Vite, Tailwind et tests Vitest
├── CONTRIBUTING.md       # Guide de contribution
├── docker-compose.yml    # Déploiement des deux services sur le serveur
└── README.md             # Démarrage local, déploiement et mise en place du défi Toyota
```

Lance les commandes `npm` depuis **`frontend/`** et les commandes Python depuis **`backend/`**.

---

## 2. Branches

```text
feature/xxx ─┐
fix/xxx ─────┼── PR ──▶ main ──▶ scan SonarCloud
docs/xxx ────┘
```

| Branche | Rôle | Mode d’intégration |
|---|---|---|
| `main` | Version stable de l’application | Par pull request après vérification de la CI et du Quality Gate |
| `<type>/<sujet>` | Branche de travail dédiée à un changement | L’auteur y pousse ses commits et ouvre une PR vers `main` |

### Règles

1. Crée ta branche depuis **`main` à jour**.
2. Regroupe sur une branche les changements qui répondent au même besoin.
3. Passe par une PR pour intégrer tes changements à `main`.
4. Supprime ta branche de travail après la fusion.

### Nommage des branches

`<type>/<sujet-court-en-kebab-case>`

| Type | Usage | Exemple |
|---|---|---|
| `feature/` | Nouvelle fonctionnalité | `feature/parcours-musee` |
| `fix/` | Correction de bug | `fix/affichage-erreur-api` |
| `refactor/` | Restructuration du code | `refactor/client-supabase` |
| `test/` | Ajout ou modification de tests | `test/statut-api` |
| `docs/` | Documentation | `docs/guide-contribution` |
| `ci/` | Pipeline ou outillage | `ci/rapports-couverture` |

### Cycle de vie d’une branche (commandes)

```bash
# 1. Partir de main à jour
git switch main
git pull --ff-only origin main

# 2. Créer sa branche
git switch -c fix/affichage-erreur-api

# 3. Préparer un commit après avoir vérifié le changement
git add frontend/src/App.tsx
git commit -m "<fix> frontend/src/App.tsx, affiche l’erreur de l’API"

# 4. Publier la branche et ouvrir une PR vers main sur GitHub
git push -u origin fix/affichage-erreur-api

# 5. Si ta branche doit intégrer des changements récents de main
git fetch origin
git merge origin/main
```

---

## 3. Format des commits

Chaque message de commit doit suivre la structure suivante :

```text
<type>(<périmètre>): <description courte à l'impératif>
```

* **`<type>`** : La nature de la modification (obligatoire, en minuscules).
* **`(<périmètre>)`** : Le module, dossier ou composant concerné (optionnel, ex: `auth`, `api`, `ui`, `readme`).
* **`<description>`** : Résumé concis de l'action (sans majuscule au début, sans point à la fin, 50 caractères max recommandés).

### Types autorisés

| Type | Signification | Exemple |
| :--- | :--- | :--- |
| **`feat`** | Ajout d'une nouvelle fonctionnalité | `feat(auth): ajoute la connexion via Google` |
| **`fix`** | Correction d'un bug | `fix(api): gère l'erreur 404 sur le profil` |
| **`refactor`** | Réorganisation du code sans changer son comportement | `refactor(utils): simplifie le formatage des dates` |
| **`chore`** | Maintenance, tâches techniques, dépendances | `chore(deps): met à jour react en v19` |
| **`docs`** | Ajout ou mise en jour de la documentation | `docs(contributing): précise les règles de commit` |
| **`style`** | Mise en forme (indentation, espaces, lint) sans impact logique | `style(header): corrige l'indentation CSS` |
| **`test`** | Ajout ou modification de tests | `test(cart): ajoute les tests unitaires du panier` |
| **`ci`** | Modification des fichiers de configuration CI/CD | `ci(github): ajoute le workflow de déploiement` |

### Règles de rédaction

1. **Un commit = une intention logique** : Évitez de mélanger un correctif de bug et une nouvelle fonctionnalité dans le même commit.
2. **Utilisez l'impératif présent** : Écrivez *"ajoute le bouton"* plutôt que *"ajout du bouton"* ou *"bouton ajouté"*.
3. **Corps du message (optionnel)** : Si le changement nécessite des explications complexes (le *pourquoi* et non le *comment*), laissez une ligne vide après le titre et détaillez votre démarche.


### Règles

- Fais des commits courts et cohérents, chacun dédié à un changement précis.
- Indique le fichier principal ou le dossier lorsque plusieurs fichiers sont concernés.
- Écris la description au présent, en minuscules et sans point final.
- Mentionne le numéro de l’issue si le commit y répond.
- Répartis les commits tout au long de la Nuit. Toyota exige **au moins 20 commits sur la Nuit** pour l’équipe. [Règles officielles du défi](https://github.com/Haingue/nuitdelinfo2026)

### Exemples

```text
+ frontend/src/App.test.tsx, teste le bouton de vérification de l’API
- backend/requirements.txt, retire une dépendance inutilisée
~ CONTRIBUTING.md, précise la procédure de relecture
<fix> frontend/src/App.tsx, affiche l’erreur de l’API (#12)
```

---

## 4. Pull Requests

- **Cible la branche `main`.**
- Remplis le [modèle de PR](.github/pull_request_template.md) avec le changement, sa raison et les vérifications effectuées. Si la PR résout une issue, ajoute `Closes #12` en remplaçant le numéro.
- **Désigne toujours au moins un autre membre de l’équipe comme reviewer pour chaque PR.** Sélectionne cette personne dans **Reviewers**, dans la barre latérale de la PR sur GitHub.
- Traite les retours du reviewer. Vérifie que la CI et le Quality Gate SonarCloud sont verts sur le dernier commit avant de fusionner.

---

## 5. CI/CD (GitHub Actions)

| Workflow | Fichier | Déclencheur | Rôle |
|---|---|---|---|
| **SonarQube** | [`build.yml`](.github/workflows/build.yml) | Push sur `main`, ouverture, mise à jour ou réouverture d’une PR | Déclenche un scan SonarQube |
| **Défi Toyota** | `.github/workflows/appeler-tps-challenge.yml` (à déposer depuis l’issue d’inscription) | Push sur `main` ou déclenchement manuel | Détecte les deux services, lance les tests et transmet les rapports de couverture au scan |

### Protéger `main` côté GitHub (administration du dépôt)

Dans **Settings → Rules → Rulesets**, exige une pull request et le contrôle Quality Gate SonarCloud avant la fusion dans `main`. Le [README](README.md#protection-de-main) détaille les étapes et la vérification sur une PR de test.

Garde le dépôt public jusqu’à la clôture du défi. Conserve le workflow Toyota à l’identique, avec son empreinte d’identité. Stocke le token de l’équipe dans le secret `SONAR_TOKEN` et garde l’ensemble des sources dans le périmètre du scan. [Règles officielles du défi](https://github.com/Haingue/nuitdelinfo2026)

### Vérifier en local avant de pousser

Après [installation des dépendances](README.md#tests-couverture-et-build), lance chaque bloc depuis la racine du dépôt.

```bash
cd frontend
npm run lint
npm run test:coverage
npm run build
```

```bash
cd backend
source .venv/bin/activate
python -m pytest --cov --cov-report=term --cov-report=xml:coverage.xml
```

Simule Supabase aux frontières de l’API pour que les tests tournent sans identifiants ni base distante. Garde les rapports de couverture et les fichiers `.env` hors de Git.

### Appliquer le TPS pendant la Nuit

- **Jidoka.** Si un contrôle échoue, suspends les fusions, corrige la régression et vérifie le retour au vert.
- **Kaizen.** Compare les résultats des scans au fil de la Nuit pour choisir les prochaines améliorations.
- **Heijunka.** Répartis les changements en petits lots sur la durée de l’événement.
- **Poka-yoke.** Ajoute un test de régression quand un défaut risque de revenir.

---

## 6. Bugs

- Ouvre une issue avec le [formulaire GitHub](.github/ISSUE_TEMPLATE/signalement.yml) pour signaler un bug ou proposer une amélioration.
- Pour un bug, indique les étapes de reproduction, le résultat observé et le résultat attendu.
- Lie l’issue à la PR de correction. Indique la cause identifiée et comment vérifier la correction.
