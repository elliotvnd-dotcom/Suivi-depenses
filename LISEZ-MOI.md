# Suivi dépenses

Application web installable : compte commun et compte personnel. Aucun serveur, aucune étape de compilation.

- Les exports bancaires (CSV, OFX) sont lus sur l'appareil et restent dans son navigateur (IndexedDB). **Ne jamais ajouter d'export ou de sauvegarde au dépôt.**
- `lecture.js` : lecture des exports et classement. `moteur.js` : stockage, doublons, virements internes, sauvegarde. `ecrans.js` : écrans et graphiques. `reglages.js` : import, réglages, installation. `sw.js` : mode hors ligne.
- À chaque modification, changer `VERSION` dans `sw.js`.

Fichier préparé par Claude : `{"format":"suivi-depenses","version":1,"ops":[{"date":"AAAA-MM-JJ","lib":"libellé exact de la banque","montant":-12.5,"compte":"commun|perso","cat":"facultatif"}]}`
