/* Textes modifiables : message d'adieu, liens et contenu des six cases (= les six postes de l'usine).
   Le mode d'emploi détaillé de chaque règle est dans guide.js. */
window.DEPART = {
  signature: 'Rodolphe',
  kicker: 'Un dernier ticket pour toute l’équipe',
  message: [
    'Demain soir, ma mission se termine. Merci à toutes et à tous pour l’accueil, l’entraide et la bonne humeur.',
    'Vous savez que je fais des jeux vidéo : plutôt qu’un long mail, je vous laisse ce ticket (toujours gagnant) et une petite usine en 3D. Ils résument ma façon de travailler avec l’IA, et le mode d’emploi la détaille, modèles à copier compris. Si ça peut servir pour la nouvelle architecture data, tant mieux !',
    'Bonne continuation, et à bientôt.',
  ],
  // Un lien vide n'est pas affiché.
  links: [
    { label: 'Mon profil LinkedIn', href: '' },
    { label: 'Mon jeu Grand Reopening sur Steam', href: 'https://store.steampowered.com/app/5426780/' },
  ],
  jackpot: '100 % des gagnants ont relu le code de l’IA.',
  steps: [
    { key: 'tri', title: 'Le ticket fait foi', tip: 'L’IA ne travaille que sur une demande validée, au périmètre écrit. Une demande floue, on la précise d’abord.',
      tool: 'Tri des demandes', desc: 'Renvoie les demandes floues pour précision.' },
    { key: 'contexte', title: 'Une page de contexte', tip: 'Règles, chemins, état du projet : une page courte vaut mieux que tout l’historique collé dans la conversation.',
      tool: 'Page de contexte', desc: 'Règles et état du projet : l’agent se trompe moins.' },
    { key: 'agent', title: 'Petits lots, un seul stylo', tip: 'Une tâche précise par agent, et jamais deux agents sur le même fichier.',
      tool: 'Agent IA', desc: 'Transforme une demande en livrable. Vite. Pas toujours juste.' },
    { key: 'tests', title: 'Zéro test, zéro succès', tip: 'Un lancement qui n’a rien exécuté n’est pas un succès. En data : compter, sommer, comparer avant et après.',
      tool: 'Tests', desc: 'Renvoient en retouche ce qui casse.' },
    { key: 'relecture', title: 'L’humain signe', tip: 'L’IA propose, l’humain vérifie. Les tests disent que ça marche, pas que c’est ce qui était demandé.',
      tool: 'Relecture humaine', desc: 'Lente, mais elle voit le hors-sujet.' },
    { key: 'commit', title: 'Un lot, un commit', tip: 'Chaque étape validée est versionnée et notée au journal : on sait toujours revenir en arrière.',
      tool: 'Commit + journal', desc: 'Versionne chaque lot livré.' },
  ],
};
