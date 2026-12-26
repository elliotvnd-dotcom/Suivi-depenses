# Serveur privé (synchronisation bancaire)

À déployer sur Vercel avec `serveur` comme « Root Directory ». Trois variables, à saisir dans Vercel et **jamais dans ce dépôt** :

- `ENABLE_APP_ID` : identifiant de l'application Enable Banking
- `ENABLE_CLE` : contenu entier du fichier `.pem`
- `CODE_ACCES` : code créé dans l'application (Importer, Relier ma banque)

Le serveur est en lecture seule et ne conserve aucune opération.
