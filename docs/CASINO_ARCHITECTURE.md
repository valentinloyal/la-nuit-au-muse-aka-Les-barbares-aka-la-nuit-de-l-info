# Architecture du casino

Le registre Python `backend/casino/rules.py` définit le catalogue, les variantes et la résolution de tous les jeux. Il utilise `secrets.randbelow`. Les tests injectent des tirages déterministes. Pydantic borne les mises et valide les paramètres de chaque jeu. FastAPI vérifie les JWT existants du projet. React présente les résultats du serveur et anime les trajectoires, cartes ou symboles à partir de ces résultats.

## Persistance et portefeuille

Supabase conserve le solde dans `wallets` et le journal dans `transactions`. La table `casino_rounds` conserve le résultat public et l’état privé d’une partie. `casino_actions` conserve l’identifiant et le résultat des actions acceptées. La RLS est active et les rôles publics sont révoqués sur les deux tables. Le client backend privilégié possède la lecture et l’exécution des RPC autorisées. Les réponses FastAPI valident une projection publique et écartent notamment le paquet restant et l’heure secrète de l’arrêt de Crash.

Les RPC prennent le verrou du portefeuille avant de régler une partie. Une mise instantanée, son résultat et son gain sont validés ensemble. Une partie persistante débite d’abord la mise, puis une action terminale applique le gain avec le nouvel état dans une seule transaction. Les identifiants d’opération, les clés du journal et la version de partie empêchent de rejouer un débit ou un crédit. L’horloge de PostgreSQL départage le cash out et l’arrêt. La base vérifie aussi le délai de reprise et limite la fréquence des écritures.

Une partie peut être en cours, terminée ou expirée. La création est atomique, donc une partie n’a aucun état d’attente observable. Une partie de Blackjack ou Craps inactive depuis 30 minutes expire à sa prochaine lecture ou action. Une partie Crash dépasse son délai dès que l’horloge serveur atteint l’arrêt prédéterminé. La lecture suivante matérialise le résultat. Cette expiration à la demande permet la reprise après un redémarrage de l’API, sans worker.

## Présence globale

Le provider de portefeuille est monté au-dessus de la navigation du site. Il transmet ses demandes au service d’activité et recharge le solde et l’historique après un gain. L’onglet conserve les identifiants de bail et d’opération dans `sessionStorage` pour reprendre un appel après actualisation. Le solde de référence reste en base.

Un seul bail peut être actif par compte. Le verrou du portefeuille sérialise les onglets et appareils. La durée est calculée à partir des intervalles serveur validés. Un intervalle au-delà de la fenêtre configurée est écarté. Le suivi s’interrompt lorsque le navigateur signale l’arrière-plan ou la perte de connexion. Comme la présence est échantillonnée, une interruption réseau trop courte pour être signalée entre deux heartbeats peut rester invisible. Les minutes complètes versent 10 tepicoins chacune et le reliquat est reporté dans le bail suivant.

- [Règles et démarrage](CASINO.md)
- [Contrat de l’API](CASINO_API.md)
