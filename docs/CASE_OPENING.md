# Caisses et collection du musée

Depuis le musée ou la galerie du casino, ouvrez **Caisses du musée**. Chaque fiche présente le prix en tepicoins, le contenu, la progression et les chances calculées pour le compte courant. Les visiteurs peuvent consulter les fiches et les sources éducatives. L’ouverture demande une connexion et une confirmation du prix.

| Caisse | Prix | Commune | Peu commune | Rare | Épique | Légendaire | Mythique |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Discovery Case | 100 tepicoins | 60 % | 25 % | 10 % | 4 % | 0,9 % | 0,1 % |
| History Case | 300 tepicoins | 25 % | 35 % | 25 % | 10 % | 4 % | 1 % |
| Time Capsule | 750 tepicoins | 5 % | 10 % | 30 % | 35 % | 15 % | 5 % |

Les trois caisses commencent avec les mêmes événements du catalogue Supabase. Une ouverture tire d’abord une rareté au prorata des poids encore disponibles, puis choisit uniformément un événement de cette rareté parmi ceux que le compte ne possède pas. Par exemple, si seules les raretés commune et rare restent dans Discovery Case, leurs chances deviennent respectivement 60/70 et 10/70. Une caisse épuisée refuse toute ouverture.

Dans **Mon compte**, **Ma collection** montre la progression, les répartitions et les dernières découvertes. Les modes **Mes événements** et **Catalogue complet** offrent les mêmes filtres, avec un filtre d’obtention supplémentaire dans le catalogue. Une fiche identifie chaque projection de 2027 à 2046 comme un scénario hypothétique. **Historique des ouvertures** conserve le prix, la rareté et le résultat enregistrés au moment du tirage.

Le portefeuille du site finance les ouvertures et continue à accumuler les récompenses de présence sur toutes ces pages. Le débit apparaît dans les transactions sous le motif `collection_purchase`. Les tepicoins restent fictifs. L’animation de révélation dure environ 6 secondes : la caisse s’ouvre, puis une bande d’événements de la caisse défile et ralentit jusqu’à s’arrêter sur l’événement obtenu, sous un repère central. Elle peut être passée ou désactivée et respecte la préférence système de réduction du mouvement.

## Mise en service

Utilise une instance de préproduction ou de développement qui possède la table `public.events` et le catalogue du musée. Une instance locale vide doit d’abord recevoir une copie autorisée du schéma et du catalogue, car ces données sont gérées en dehors du dépôt. Les tests PostgreSQL construisent leur propre table et utilisent des événements de démonstration.

Applique les migrations versionnées dans l’ordre suivant après les migrations existantes du compte, du portefeuille et du casino.

1. [20261204102000_event_collection.sql](../supabase/migrations/20261204102000_event_collection.sql) crée les tables, les index, les politiques et la RPC atomique. Elle initialise les trois caisses et associe les événements présents.
2. [20261204103000_collection_reads.sql](../supabase/migrations/20261204103000_collection_reads.sql) installe les RPC de consultation privée et les agrégats de collection.

Depuis la racine, sur une instance locale déjà préparée, passe d’abord en revue les changements avec `supabase db push --dry-run`, puis applique-les avec `supabase db push`. Pour une instance hébergée de l’équipe, sélectionne explicitement la cible et examine d’abord `supabase db push --dry-run --remote`. [Gestion des migrations Supabase](https://supabase.com/docs/guides/deployment/database-migrations)

Si `/api/wallet` répond 200 alors que `/api/cases` renvoie `case_schema_unavailable`, vérifie que le projet lié à la CLI correspond à `SUPABASE_URL`. Après avoir vérifié que le dry run liste les deux migrations de collection, applique-les avec `supabase db push --remote`. La clé de service de l’API permet d’appeler les RPC. La CLI demande une session Supabase disposant de l’accès au projet pour déployer le schéma. [Commandes Supabase pour les projets hébergés](https://supabase.com/docs/guides/local-development/local-and-hosted-projects)

[Le seed réexécutable](../supabase/seeds/cases.sql) est utile pour associer les événements ajoutés après l’installation. Dans la console SQL de l’instance voulue ou avec `psql`, exécute-le avec le rôle propriétaire de la migration. Il ajoute les associations manquantes aux trois caisses initiales et préserve les prix, les poids et les associations désactivées. Pour bannir durablement un événement d’une de ces caisses tout en conservant la possibilité de rejouer le seed, passe son association à `is_active = false`.

Pour configurer une caisse, ajuste `cases`, `case_rarity_weights` et `case_contents` côté PostgreSQL. Modifie ensemble les poids d’une caisse active dans une transaction qui totalise 10 000 points de base. Le serveur lit ces paramètres à chaque consultation et chaque ouverture.

## Garanties et tests

La RPC d’ouverture verrouille le portefeuille de l’utilisateur, puis écrit le débit, l’ouverture et l’événement obtenu dans la même transaction. Une clé d’idempotence permet de reprendre une demande interrompue en renvoyant le résultat initial. La collection et l’historique sont isolés par utilisateur. Les RPC métier sont accessibles au rôle privilégié du backend et les tables personnelles disposent aussi de politiques RLS.

Le [guide backend](../backend/README.md#tests-et-couverture) indique comment exécuter les tests PostgreSQL jetables. Ceux-ci vérifient le débit, le rejeu, la concurrence, le retour arrière, le filtrage et les politiques RLS. Les tests Vitest couvrent la consultation, la confirmation, la reprise après une coupure, la révélation et le compte. La CI exige 80 % de couverture côté Python et 80 % pour les lignes, instructions, branches et fonctions côté frontend.

[Contrat HTTP](CASE_OPENING_API.md) · [Sources graphiques](ASSET_LICENSES.md)
