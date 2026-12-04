# Casino de La Nuit au Musée

Le casino propose neuf jeux solo avec des tepicoins. Les tepicoins restent liés au compte. Le solde initial est de zéro. Une minute de présence validée sur une page du musée crédite automatiquement 10 tepicoins. Les gains sont versés sur le même portefeuille et les mises et gains apparaissent dans l’historique des transactions. Le casino fonctionne sans argent réel, conversion, transfert, crédit ni dette.

## Démarrer en local

1. Crée une instance Supabase de développement, applique les migrations et configure le projet d’authentification. [Guide du backend](../backend/README.md)
2. Dans `backend/`, copie `.env.example` vers `.env`, renseigne les valeurs du projet de développement, puis lance l’API.

   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   python -m pip install -r requirements.txt -r requirements-test.txt
   python -m uvicorn main:app --reload
   ```

3. Dans `frontend/`, copie `.env.example` vers `.env`, renseigne l’URL et la clé publiable de ce même projet, puis lance Vite.

   ```bash
   npm ci
   npm run dev
   ```

4. Connecte-toi au musée, puis ouvre [le casino local](http://localhost:5173/casino). Les règles sont accessibles avant de se connecter et avant de miser. Le réglage **Animations** laisse les résultats lisibles à l’arrêt. L’interface respecte aussi la préférence système de réduction des mouvements.

Applique les migrations d’origine avant `20261204100000_global_activity.sql` et `20261204101000_casino.sql`. Le nouveau code reprend les variables existantes. `ACTIVITY_MAX_GAP_SECONDS` vaut 30 par défaut. Les clients utilisent `VITE_API_URL=/api`, `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` ou l’alias existant `VITE_SUPABASE_ANON_KEY`. La clé privilégiée reste dans l’environnement backend. [Configuration complète](../backend/README.md#configurer-supabase)

## Règles et probabilités

La mise est un entier compris entre 1 et 1 000 000, limité par le solde. Les retours indiqués sont bruts, mise comprise. Un résultat gagné à 2× avec une mise de 10 rapporte donc 20 tepicoins après le débit initial de 10. Les gains fractionnaires sont arrondis à l’entier inférieur. Les probabilités sont indépendantes du joueur et de son historique.

| Jeu | Règles et probabilités | Retour brut |
| --- | --- | --- |
| Dice | Tirage uniforme parmi 1 à 100. Miser strictement sous le seuil \(t\) donne \(t-1\) issues gagnantes sur 100. Au-dessus, \(100-t\) issues sur 100. | Mise × 98 ÷ nombre d’issues gagnantes |
| Coin Flip | Chaque face a une probabilité de 1/2. | 2× si la face correspond |
| Plinko | De 1 à 10 billes par lancer, avec la même mise par bille et des tirages indépendants. Huit déviations à gauche ou à droite avec une probabilité de 1/2 chacune. Les neuf cases ont les probabilités 1, 8, 28, 56, 70, 56, 28, 8 et 1 sur 256. | Par bille et de gauche à droite 8×, 3×, 1×, 0×, 0×, 0×, 1×, 3×, 8× |
| Crash | Arrêt uniforme parmi les 401 centièmes de 1,00× à 5,00×. Un centième dure 40 ms. À \(m\) centièmes, la chance de pouvoir encore encaisser est \((500-m)/401\). | Multiplicateur au moment de l’encaissement côté base, 0 si l’arrêt l’a précédé ou coïncide |
| Slots | Trois rouleaux tirent indépendamment un symbole parmi trois. Trois identiques avec probabilité 3/27, exactement deux avec probabilité 18/27 et tous différents avec probabilité 6/27. | Respectivement 5×, 1×, 0× |
| Blackjack | Un paquet de 52 cartes par partie, tirées sans remise. Les as valent 1 ou 11. Le croupier reste sur tout 17. Le joueur peut tirer ou rester. Une main atteignant 21 reste automatiquement. La probabilité du blackjack initial est de 32/663. | 2,5× pour un blackjack naturel gagnant, 2× pour une autre victoire, 1× pour une égalité, 0 pour une défaite |
| Roulette | Roulette européenne de 0 à 36. Un numéro a une probabilité de 1/37. Rouge, noir, pair et impair ont chacun une probabilité de 18/37. Le zéro est vert. | 36× pour le numéro, 2× pour la couleur ou la parité |
| Pierre, feuille, ciseaux | Choix du musée uniforme. Pierre bat ciseaux, ciseaux bat feuille, feuille bat pierre. Chaque issue a une probabilité de 1/3. | 2× victoire, 1× égalité, 0× défaite |
| Craps | Variante Pass Line. Au premier lancer, 7 ou 11 gagne, 2, 3 ou 12 perd. Sinon, le total devient le point. Répéter jusqu’au point, qui gagne, ou au 7, qui perd. La probabilité totale de gagner est 244/495. | 2× pour une victoire |

Au blackjack, un blackjack naturel bat une main à 21 obtenue après un tirage. Les deux blackjacks naturels donnent une égalité. Le doublement, le split, l’assurance et l’abandon volontaire sont hors de cette variante. Après 30 minutes sans action, une partie de Blackjack ou de Craps expire et la mise reste débitée.

## Vérifier

Dans `frontend/`, lance `npm run lint`, `npm run test:coverage` et `npm run build`. Les rapports sont disponibles dans `frontend/coverage/lcov.info` et `frontend/coverage/index.html`. Le seuil de 80 % s’applique aux lignes, aux fonctions, aux instructions et aux branches.

Dans `backend/`, lance `python -m pytest --cov --cov-branch --cov-report=term-missing --cov-report=xml:coverage.xml --cov-fail-under=80` dans le venv. La CI fournit un PostgreSQL jetable pour vérifier les migrations, les droits et les transactions concurrentes. [Commande locale équivalente](../backend/README.md#tests-et-couverture)

La CI transmet les deux rapports au scan SonarCloud et attend le Quality Gate. Le workflow Toyota reste en place.

- [Contrat de l’API](CASINO_API.md)
- [Architecture et garanties transactionnelles](CASINO_ARCHITECTURE.md)
