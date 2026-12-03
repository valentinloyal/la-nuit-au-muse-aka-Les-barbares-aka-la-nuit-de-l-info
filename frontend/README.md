# Frontend de La Nuit au Musée

Le site utilise React, TypeScript, Vite et Tailwind CSS. Exécute les commandes suivantes depuis le dossier `frontend/`.

```bash
npm ci
cp -n .env.example .env
npm run dev
```

Ouvre [localhost:5173](http://localhost:5173). Si le fichier `package-lock.json` n’a pas encore été généré, lance `npm install` à la première installation puis versionne le fichier obtenu.

## Variables d’environnement

```dotenv
VITE_API_URL=/api
```

En développement, le proxy de `vite.config.ts` envoie les requêtes `/api` vers FastAPI sur `http://127.0.0.1:8000`. Démarre aussi le [backend](../backend/README.md) pour utiliser le bouton **Tester l’API**. Redémarre Vite après un changement du fichier `.env`.

Les variables préfixées par `VITE_` sont accessibles dans le navigateur. Les identifiants privés restent dans le backend.

## Vérifier et compiler

```bash
npm run lint
npm run build
```

Vite écrit le résultat de compilation dans `dist/`.
