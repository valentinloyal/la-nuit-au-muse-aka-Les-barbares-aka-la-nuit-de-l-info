# Backend de La Nuit au Musée

L’API utilise FastAPI et le client Python de Supabase. Exécute les commandes suivantes depuis le dossier `backend/` avec Bash.

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp -n .env.example .env
python -m uvicorn main:app --reload
```

Si Ubuntu refuse de créer l’environnement virtuel faute de module `venv`, installe `python3-venv` avec `sudo apt install python3-venv`, puis relance la création.

## Configurer Supabase

Dans le tableau de bord Supabase du projet, récupère l’URL du projet et sa clé publiable. Renseigne ces valeurs dans `backend/.env`.

```dotenv
SUPABASE_URL=https://identifiant-du-projet.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Les routes qui utilisent la base passent par `get_supabase()` dans `database.py`. Avec la clé publiable, l’accès aux données dépend des permissions et des politiques RLS définies dans Supabase.

## Vérifier le démarrage

```bash
curl -fsS http://127.0.0.1:8000/api/health
```

La réponse attendue est `{"status":"ok"}`. Cette route vérifie que FastAPI répond. Les requêtes des routes qui utilisent la base permettent de vérifier Supabase.

La documentation interactive est disponible sur [127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).
