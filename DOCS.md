# La Nuit au Musée — Brief du projet

## 1. Présentation du projet

**La Nuit au Musée** est une plateforme web interactive et collaborative s’inscrivant dans les principes du Web 2.0. Elle prend la forme d’un musée numérique retraçant les événements marquants de notre société entre **2006 et 2046**, soit une période de 40 ans mêlant passé, présent et futur.

Le musée s’articule autour de différentes thématiques :

- Culture et société ;
- Sciences et découvertes ;
- Informatique et technologies.

Les visiteurs peuvent explorer les événements historiques, découvrir des projections du futur, enrichir le contenu du musée et participer à des activités interactives.

L’objectif est de proposer une expérience immersive, ludique, accessible et participative, dans laquelle chaque utilisateur devient un acteur de l’évolution du musée.

## 2. Les cinq défis de la Nuit de l’Info

### 2.1. All in sur l’expérience utilisateur

**Thème :** Ergonomie et accessibilité  
**Statut :** À faire

Le site intègre un casino virtuel permettant aux visiteurs de gagner des jetons et de débloquer des objets de collection.

Chaque utilisateur reçoit automatiquement cinq jetons par minute passée dans les espaces Casino et Collection.

Fonctionnalités attendues :

- Affichage du solde de jetons ;
- Système de récompenses automatiques ;
- Collection d’objets à débloquer ;
- Affichage de la progression de la collection ;
- Navigation accessible au clavier ;
- Interface responsive ;
- Prise en compte des bonnes pratiques d’accessibilité numérique.

Les jetons sont exclusivement virtuels, sans valeur monétaire, sans achat avec de l’argent réel et sans possibilité de retrait.

### 2.2. Développez façon TPS

**Thème :** Sécurité, qualité et amélioration continue  
**Statut :** À faire

Le développement du projet s’appuie sur les principes du Toyota Production System (TPS), notamment l’amélioration continue et la qualité du code.

Le dépôt GitHub public intègre le workflow Toyota fourni lors de l’inscription au défi.

Objectifs techniques :

- Mise en place d’une intégration continue (CI) ;
- Protection de la branche `main` ;
- Intégration de SonarCloud et de son Quality Gate ;
- Tests unitaires du frontend avec Vitest ;
- Tests unitaires du backend avec pytest ;
- Transmission des rapports de couverture à SonarCloud ;
- Vérification automatique de la qualité du code ;
- Réalisation d’au moins 20 commits répartis sur la durée de l’événement.

[Voir le défi](https://www.nuitdelinfo.com/defis/01a22d66-47a5-78af-bc8f-61b1e59273e3)

### 2.3. Faire revenir une mascotte d’antan

**Thème :** Ergonomie du web  
**Statut :** À faire

Une mascotte inspirée des assistants emblématiques des débuts du Web accompagne les visiteurs tout au long de leur expérience.

Elle incarne le guide du musée et apporte une dimension nostalgique à l’interface.

Fonctionnalités attendues :

- Présence de la mascotte sur les différentes pages ;
- Animations et interactions contextuelles ;
- Conseils et informations sur le musée ;
- Assistance à la navigation ;
- Ouverture d’une fenêtre de discussion interactive ;
- Possibilité de masquer la mascotte.

### 2.4. To IA or not to BE

**Thème :** Chatbot et intelligence artificielle  
**Statut :** À faire

La mascotte dispose d’un chatbot permettant aux visiteurs de dialoguer directement avec leur guide virtuel.

L’intelligence artificielle doit conserver une personnalité cohérente avec l’univers du musée.

Fonctionnalités attendues :

- Interface de discussion intégrée à la mascotte ;
- Réponses aux questions des visiteurs ;
- Explication des événements historiques ;
- Présentation des différents espaces du musée ;
- Accompagnement dans la découverte des collections ;
- Distinction entre les faits historiques et les projections fictives du futur.

Ce défi s’appuie directement sur celui de la mascotte, permettant de mutualiser les fonctionnalités et de renforcer la cohérence du projet.

### 2.5. Litha Coffee Loading – Faites couler le café, pas les performances !

**Thème :** UX/UI et animation web  
**Statut :** À faire

Les temps de chargement du site sont accompagnés d’une animation représentant une tasse de café qui se remplit progressivement.

Cette animation doit améliorer l’expérience utilisateur sans dégrader les performances du site.

Contraintes techniques :

- Animation légère, de préférence réalisée en CSS ou SVG ;
- Absence de dépendance lourde ;
- Disparition dès que le contenu est disponible ;
- Compatibilité avec les appareils mobiles ;
- Respect de la préférence `prefers-reduced-motion` ;
- Absence de délai artificiel imposé au visiteur.

## 3. Dimension collaborative — Web 2.0

Le musée ne se limite pas à présenter du contenu statique. Les utilisateurs participent activement à sa construction et à son évolution.

### 3.1. Frise chronologique interactive

Le musée est organisé autour d’une frise chronologique allant de 2006 à 2046.

Les événements sont répartis en deux catégories :

- **Le passé et le présent :** événements réels, documentés et vérifiables.
- **Le futur :** événements imaginés et proposés par la communauté.

Chaque événement dispose d’un titre, d’une description, d’une date, d’une catégorie et éventuellement d’une illustration.

Une distinction visuelle claire permet de différencier les faits historiques des projections fictives.

### 3.2. Proposition d’événements futurs

Les utilisateurs peuvent imaginer et soumettre des événements susceptibles de se produire dans les années à venir.

Une proposition contient :

- Un titre ;
- Une description ;
- Une date prévisionnelle ;
- Une catégorie ;
- Une illustration facultative ;
- L’identité de son auteur ;
- Un nombre de jetons reçus.

Les propositions sont accessibles à l’ensemble de la communauté.

### 3.3. Système de vote par jetons

Les visiteurs peuvent soutenir leurs événements futurs favoris en misant les jetons obtenus dans le casino.

Le nombre de jetons engagés sur une proposition détermine sa popularité auprès de la communauté.

Chaque semaine :

1. Les utilisateurs soumettent de nouveaux événements.
2. La communauté mise ses jetons sur les propositions.
3. Les événements sont classés selon le nombre de jetons reçus.
4. Les trois événements ayant obtenu le plus de jetons sont sélectionnés.
5. Les événements sélectionnés rejoignent officiellement la frise du futur.

Ce système permet au musée d’évoluer continuellement selon l’imagination collective de ses visiteurs.

## 4. Casino virtuel

Le casino constitue le principal espace ludique du site. Il permet aux utilisateurs de gagner des jetons, d’obtenir des objets de collection et de soutenir les événements futurs proposés par la communauté.

### 4.1. Case Opening

Un système d’ouverture de caisses inspiré de Counter-Strike.

Les caisses contiennent différents objets de collection, répartis selon plusieurs niveaux de rareté :

- Commun ;
- Peu commun ;
- Rare ;
- Épique ;
- Légendaire.

Chaque ouverture déclenche une animation révélant l’objet obtenu. Les probabilités d’obtention sont consultables par les utilisateurs.

### 4.2. Jeux de cartes

Le casino propose plusieurs jeux de cartes classiques adaptés à une économie virtuelle.

Jeux envisagés :

- Blackjack ;
- Poker ;
- Autres mini-jeux de cartes.

Les joueurs utilisent leurs jetons virtuels pour participer aux parties et tenter d’augmenter leur solde.

### 4.3. Upgrader

L’Upgrader permet aux utilisateurs de tenter de transformer un objet de leur collection en un objet de rareté ou de valeur virtuelle supérieure.

La probabilité de réussite dépend de la valeur de l’objet engagé et de celle de l’objet souhaité.

En cas de réussite, le joueur obtient le nouvel objet. En cas d’échec, l’objet engagé est perdu.

Les probabilités sont affichées avant chaque tentative.

### 4.4. Roue de la fortune

Une roue interactive permet aux utilisateurs de tenter de remporter différentes récompenses :

- Jetons ;
- Objets de collection ;
- Caisses ;
- Bonus virtuels.

La roue dispose d’une animation de rotation et d’un système de récompenses aléatoires.

## 5. Système de collection

Chaque utilisateur possède un inventaire personnel regroupant les objets obtenus au cours de son expérience.

Les objets de collection peuvent représenter des éléments emblématiques des différentes époques du musée :

- Ordinateurs et consoles ;
- Inventions scientifiques ;
- Technologies historiques ;
- Objets culturels ;
- Références aux débuts d’Internet ;
- Objets futuristes imaginaires.

Chaque objet dispose de ses propres caractéristiques : nom, description, illustration, rareté, époque et valeur virtuelle.

La collection encourage les visiteurs à découvrir les différentes périodes du musée tout en progressant dans les activités du site.

## 6. Économie virtuelle

Le système de jetons relie les différentes fonctionnalités de la plateforme.

### Obtention des jetons

- Temps passé dans les espaces Casino et Collection : cinq jetons par minute ;
- Victoires aux mini-jeux ;
- Récompenses de la roue de la fortune.

### Utilisation des jetons

- Participation aux mini-jeux ;
- Ouverture de caisses ;
- Obtention d’objets de collection ;
- Soutien aux propositions d’événements futurs.

Toutes les transactions doivent être validées côté serveur afin d’empêcher la modification frauduleuse des soldes depuis le navigateur.

## 7. Architecture technique

| Composant | Technologie |
|---|---|
| Frontend | React |
| Langage frontend | TypeScript |
| Outil de développement et de build | Vite |
| Framework CSS | Tailwind CSS |
| Backend | Python / FastAPI |
| Base de données | PostgreSQL via Supabase |
| Authentification | Supabase Auth |
| Variables d’environnement | `.env` |
| Tests frontend | Vitest |
| Tests backend | pytest |
| Intégration continue | GitHub Actions |
| Analyse de la qualité du code | SonarCloud |
| Gestion des versions | Git / GitHub |

## 8. Principales pages du site

| Page | Description |
|---|---|
| Accueil | Présentation du musée et accès aux différents espaces |
| Musée | Exploration des événements de 2006 à 2046 |
| Communauté | Consultation des événements proposés par les utilisateurs |
| Proposition | Création d’un nouvel événement futur |
| Classement | Classement hebdomadaire des événements selon les jetons reçus |
| Casino | Accès aux différents mini-jeux |
| Collection | Consultation des objets débloqués et de la progression |
| Profil | Informations personnelles, solde et statistiques |

La mascotte et son chatbot restent accessibles depuis les différentes pages du site.

## 9. Priorités de développement

### P0 — Fonctionnalités indispensables (MVP)

- Structure du frontend et du backend ;
- Base de données et authentification ;
- Frise chronologique du musée ;
- Proposition d’événements futurs ;
- Système de vote par jetons ;
- Sélection des trois événements hebdomadaires ;
- Système d’économie virtuelle ;
- Intégration continue et SonarCloud.

### P1 — Validation des cinq défis

- Mascotte interactive ;
- Chatbot intégré ;
- Animation de chargement Coffee Loading ;
- Casino fonctionnel avec au moins un mini-jeu ;
- Système de collection ;
- Récompense automatique de cinq jetons par minute ;
- Accessibilité et responsive design.

### P2 — Fonctionnalités supplémentaires

- Blackjack ;
- Poker ;
- Case Opening avancé ;
- Upgrader ;
- Roue de la fortune ;
- Statistiques personnelles ;
- Animations supplémentaires ;
- Enrichissement des collections.

## 10. Objectif final

La Nuit au Musée ambitionne de réunir trois dimensions complémentaires :

- **Éducative :** découvrir les événements qui ont marqué notre histoire récente.
- **Collaborative :** imaginer collectivement les événements des prochaines décennies.
- **Ludique :** proposer une expérience interactive reposant sur les mini-jeux, les collections et les récompenses virtuelles.

Le musée est ainsi conçu comme un espace vivant, évolutif et communautaire, dans lequel les visiteurs ne se contentent pas de découvrir l’histoire : ils participent également à l’écriture du futur.