# Le Grand Départ

Message d'adieu jouable, sans installation : un ticket à gratter (30 s), une usine en 3D (3 min) et un mode d'emploi (5 min) qui détaille chaque règle avec un modèle à copier. Three.js r149 (licence MIT) est inclus dans `vendor/`, jsDelivr ne sert qu'en secours.

En ligne : https://rrdatas.github.io/le-grand-depart/

- Textes, signature et liens : `config.js` (un lien vide n'est pas affiché). Mode d'emploi : textes en haut de `guide.js`.
- Adresses directes : `#ticket`, `#usine`, `#guide`, `#guide-contexte` (une fiche : tri, contexte, agent, tests, relecture, commit).
- Ouvrir `index.html` dans un navigateur suffit pour essayer ; pour partager, héberger le dossier (GitHub Pages, itch.io en jeu HTML, Netlify Drop) et envoyer le lien plutôt qu'une pièce jointe.
- Essais : `node tests/sim.test.js` (logique des 4 niveaux) puis `node tests/drive.mjs all` (Chrome sans fenêtre, vrais clics, captures dans `tests/out`).
