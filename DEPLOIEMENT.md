# Biopep sur Vercel et Supabase

1. Utiliser un projet Vercel autorisé pour le site commercial. Charger les fichiers
   dans un checkout propre lié au projet, puis créer un déploiement de prévisualisation.
2. Dans Supabase, exécuter supabase-mvp.sql dans SQL Editor. Les nouvelles tables
   sont dans le schéma biopep_mvp. Les anciennes tables public et Supabase Auth ne
   sont pas utilisées par cette version et ne sont pas modifiées.
3. Dans Vercel, définir BIOPEP_DATABASE_URL pour Preview puis Production avec
   la chaîne PostgreSQL du pooler Supabase (port 6543). Garder la chaîne côté serveur.
   Facultatif : BIOPEP_WHATSAPP contient le numéro de destination au format +international.
4. Depuis un environnement de confiance disposant de psycopg, régler
   BIOPEP_DATABASE_URL dans l'environnement local et exécuter :
   python server.py --admin "+NUMERO1" "+NUMERO2"
   Choisir les mots de passe au clavier. Cette commande remplace les droits admin
   de ce schéma. Les comptes et messages de la démo SQLite restent sur le PC.
5. Vérifier la prévisualisation de bout en bout : catalogue et fiches, inscription
   d'un compte de test, demande avec référence produit, réponse admin, import d'une
   photo, masquage et remise en visibilité. Promouvoir seulement après validation.

Le projet Vercel sert les pages statiques et une fonction Python qui conserve
les données dans PostgreSQL. SQLite reste disponible pour les tests locaux.
