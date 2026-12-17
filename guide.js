/* Le mode d'emploi : chaque règle du ticket (= chaque poste de l'usine) en version détaillée.
   Les textes sont en haut, modifiables. Mise en forme : **gras**, *italique*, `code`. */
window.GUIDE = {
  title: 'Le mode d’emploi',
  lead: 'Les six cases du ticket et les six postes de l’usine, en version détaillée : pourquoi chaque règle existe, comment je l’applique sur mon jeu, un modèle à copier et sa traduction pour une équipe data.',
  how: [
    'Les agents travaillent **directement dans le dépôt Git** du jeu : ils lisent le code, compilent, lancent les tests et créent un commit par étape validée. Rien n’est copié-collé depuis une fenêtre de discussion.',
    'J’utilise **deux agents**, Claude Code et Codex. Ils se répartissent les lots (fonctionnalités, construction des versions) et se passent le relais par des fichiers de passation versionnés dans le dépôt.',
    'Ils sont **branchés sur mes outils** par des connecteurs (MCP, un standard pour relier un agent à un outil) : le tableau de tickets, le moteur du jeu, le navigateur.',
    '**Moi, je choisis, je commente, je relis et je joue.** Je garde les priorités, la validation finale et tout ce qui est irréversible.',
  ],
  // Libellés courts du menu des règles.
  nav: { tri: 'Le ticket', contexte: 'Le contexte', agent: 'L’agent', tests: 'Les tests', relecture: 'La relecture', commit: 'Le commit' },
  loop: 'Les tests et la relecture renvoient en retouche ce qui ne va pas ; seul ce qui passe les deux est commité. C’est exactement ce que simule l’usine : un poste mal placé y gâche du travail, et seul cet ordre réussit le dernier niveau.',

  steps: {
    tri: {
      why: 'Un agent ne sait pas dire non : donnez-lui une idée vague, il produira quand même quelque chose, souvent à côté. Le ticket fixe ce qui est demandé, ce qui ne l’est pas et comment on saura que c’est fini. C’est aussi la trace de qui a décidé quoi.',
      how: [
        '**Un seul tableau** (Trello pour moi ; Jira ou les tickets GitHub font aussi bien), que l’agent lit lui-même grâce à un connecteur.',
        '**Une étiquette = feu vert.** Une carte sans étiquette reste une idée : l’agent n’y touche pas. Je n’ai rien à répéter dans la conversation.',
        '**Mes commentaires sur la carte sont des consignes.** L’agent les relit avant de commencer et avant de clôturer ; si deux commentaires se contredisent, le plus récent l’emporte.',
        '**Chaque carte dit quand c’est fini** : des critères vérifiables, pas « améliorer l’écran ».',
        '**Les colonnes suivent les preuves** : *En cours* une fois commencé, *À tester* si les contrôles manquent, *Testé par l’IA* avec les références des tests, *Validé* seulement quand un humain a confirmé.',
        '**L’état réel d’abord** : avant de coder, l’agent vérifie ce qui existe. Une carte restée étiquetée est peut-être déjà faite.',
        '**Un compte rendu sur la carte** en fin de travail : commit, tests lancés, limites.',
      ],
      model: { title: 'Modèle de ticket', text:
`Titre : verbe + objet (ex. « Signaler les doublons à l’import clients »)

Pourquoi : le besoin, et pour qui.

Périmètre
- Ce qui change : …
- Ce qui ne change pas : …

Fini quand
- [ ] critère vérifiable 1
- [ ] critère vérifiable 2

Validation attendue : commande de test, contrôle chiffré, capture…
Données / fichiers concernés : …
Hors périmètre : …` },
      traps: [
        'Le ticket fourre-tout : trois sujets dans une carte, donc trois raisons de ne jamais la fermer.',
        'Une consigne importante donnée seulement dans la conversation : elle disparaît à la session suivante. Si elle compte, elle va sur la carte.',
        'Passer une carte en *Validé* parce que l’IA l’affirme : la dernière colonne demande toujours un humain.',
      ],
      data: [
        'Un ticket par table, flux ou indicateur migré, avec la règle de gestion écrite dedans (ex. « un client actif = au moins un achat sur 12 mois glissants »).',
        'Un critère de fin chiffré : même nombre de lignes et mêmes totaux que l’ancien système sur une période de référence, à une tolérance près.',
        'Le responsable métier pose l’étiquette : c’est lui qui donne le feu vert sur la définition.',
      ],
      story: 'Sur mon jeu, tout passe par le tableau : je pose une étiquette sur une carte et j’écris mes retours en commentaire. À la session suivante, l’agent relit le tableau et reprend sans que je réexplique.',
    },

    contexte: {
      why: 'Chaque session repart de zéro : l’agent ne se souvient pas de la veille. Sans contexte, il devine les conventions, et il devine mal. Avec trop de contexte, il se noie et coûte cher. Le bon contexte, c’est ce qu’il ne peut pas deviner en lisant le code.',
      how: [
        '**Un fichier de règles à la racine du dépôt** (`AGENTS.md`, `CLAUDE.md`…), que les agents chargent automatiquement à chaque session. Il contient des règles, pas une histoire.',
        '**Une page d’état courte**, à part : version en cours, chemins utiles, chantiers ouverts. Je la mets à jour quand ça change et j’en retire ce qui est périmé.',
        '**Des décisions datées et motivées** : « Décision du 21/10 : … parce que … ». L’agent sait ce qui remplace quoi.',
        '**Des liens plutôt que des copies** : « la méthode de test est dans `docs/TESTS.md` », et l’agent ne lit que la section utile.',
        '**Chaque erreur qui se répète devient une ligne de règle.** Le fichier grandit comme ça, pas en essayant de tout prévoir le premier jour.',
        '**Pour chaque tâche, une consigne courte** : objectif, point de départ, fichiers concernés, contraintes, critères de fin (le modèle est dans la fiche suivante).',
      ],
      model: { title: 'Squelette de fichier de règles (AGENTS.md)', text:
`# Instructions du projet

## Le projet en cinq lignes
Ce que c’est, pour qui, où on en est, où est le code.

## Règles non négociables
- Ne jamais écrire en production ; ne jamais committer de secret.
- Ne jamais réécrire l’historique Git ni forcer un push.
- Demander avant toute action irréversible.

## Où sont les choses
- Code : src/…   Tests : make test   Docs : docs/…
- État du projet : docs/CONTEXTE.md (à lire en premier)

## Tickets
- Tableau : … ; une étiquette = feu vert.
- Les commentaires du responsable sont des consignes.

## Validation
- Changement de logique : tests unitaires + …
- Un lancement qui n’a exécuté aucun test n’est pas un succès.
- Rapporter : commandes, nombre de tests, résultat, chemin du log.

## Versionnement
- Un commit par étape validée : quoi, pourquoi, tests passés.

## Décisions (datées)
- 21/10 : … parce que …` },
      traps: [
        'Coller tout l’historique dans la conversation : l’agent retient le bruit et oublie la règle.',
        'Un fichier jamais mis à jour : un chemin faux dans le contexte coûte plus cher qu’aucun chemin.',
        'Des souhaits vagues (« code propre », « sois rigoureux ») : préférer des règles vérifiables (« lancer `make test` avant chaque commit »).',
      ],
      data: [
        'Le glossaire métier est le contexte le plus précieux : définition exacte de chaque indicateur, unités, fuseaux horaires, règles d’arrondi.',
        'Décrire les environnements (dev, recette, production) et ce que l’agent a le droit d’y faire : lecture seule en production, par exemple.',
        'Lister les sources, leurs schémas et les conventions de nommage, avec un lien vers le catalogue plutôt qu’une copie.',
        'Jamais de données personnelles ni de secrets dans ce fichier : il est versionné et lu par l’outil.',
      ],
      story: 'Exemple vécu : les agents gardaient une copie complète du jeu à chaque essai, et le disque se remplissait. Une ligne datée dans le fichier de règles a suffi : « ne garder que les deux dernières versions ». Depuis, chaque livraison se termine par ce nettoyage.',
    },

    agent: {
      why: 'Plus la demande est grosse, plus l’agent improvise, et plus la relecture devient impossible. Un petit lot se vérifie, se commite et s’annule facilement. Et deux agents qui écrivent dans le même fichier s’écrasent mutuellement sans le savoir.',
      how: [
        '**Un lot = ce qu’on peut vérifier et committer d’un coup** : un ticket, ou une étape d’un gros ticket.',
        '**Un seul agent écrit dans un fichier donné.** D’autres peuvent travailler en parallèle, mais sur des sujets vraiment indépendants.',
        '**Le chef d’orchestre garde les décisions** : un agent principal (ou moi) découpe, relit, intègre et commite ; l’exécutant fait une tâche bornée et rend un compte rendu. Pas de délégation en cascade.',
        '**L’état réel avant tout** : « regarde ce qui existe avant de modifier ».',
        '**Le droit de poser une question** : s’il manque une information, une seule question précise, et l’agent avance sur le reste en attendant.',
        '**Quand une approche échoue deux fois**, on s’arrête et on réfléchit au lieu de relancer la même chose.',
      ],
      model: { title: 'Modèle de consigne de délégation', text:
`Objectif (observable) : …
Point de départ : branche ou commit, état actuel en deux lignes.
Fichiers autorisés : … (et rien d’autre)
Contraintes : conventions, ce qu’il ne faut pas toucher.
Fini quand : critères + commandes de validation à lancer.
Logs : à écrire dans …

Compte rendu attendu :
- statut : prêt pour relecture, ou bloqué (et pourquoi)
- fichiers et comportements modifiés
- commandes réellement lancées, codes de sortie, résultats
- limites : ce qui n’a pas été fait ou vérifié
Tu ne commites pas : je relis, puis je commite.` },
      traps: [
        '« Refais tout le module » : impossible à relire, donc impossible à valider.',
        'Deux agents sur le même fichier, ou sur le même schéma de base : le dernier qui écrit gagne, sans prévenir.',
        'Laisser l’exécutant déclarer lui-même son travail livré.',
      ],
      data: [
        'Un lot = un modèle, une table ou un flux. Migrer table par table plutôt que tout le schéma d’un coup.',
        'Un seul propriétaire par schéma partagé pendant un lot ; les autres travaillent sur une copie ou une branche.',
        'Nommer la source de vérité dans la consigne (« les chiffres de référence sont ceux de l’ancien flux sur mars »).',
      ],
      story: 'Sur mon jeu, pendant qu’un agent développe une fonctionnalité, l’autre peut construire et vérifier les versions Windows et Linux. Ils ne touchent jamais les mêmes fichiers en même temps et se passent le relais par écrit, dans le dépôt.',
    },

    tests: {
      why: 'Un agent peut écrire « tests OK » de très bonne foi : le filtre ne correspondait à rien, la commande a planté avant de commencer, ou ce n’étaient pas les bons tests. Seul un compte rendu chiffré fait foi. Et les critères doivent être écrits avant de coder, sinon on teste ce qui a été fait, pas ce qui était demandé.',
      how: [
        '**Écrire le « fini quand » avant de lancer l’agent**, dans le ticket.',
        '**Exiger des chiffres** : nombre de tests exécutés, réussis, échoués et ignorés, code de sortie, chemin du log.',
        '**Plusieurs niveaux** : des tests de logique rapides à chaque lot, des essais de bout en bout pour tout ce que l’utilisateur voit.',
        '**Tester comme un humain quand c’est visible** : sur mon jeu, des essais lancent le vrai jeu, envoient de vrais clics et de vraies touches, prennent des captures… et on les regarde.',
        '**Un test qui échoue ne se « corrige » pas en le modifiant** sans explication : on comprend d’abord pourquoi il échoue.',
        '**Garder les échecs visibles** : un échec expliqué vaut mieux qu’un succès inventé.',
      ],
      model: { title: 'Modèle de compte rendu de test', text:
`Commande : …
Tests exécutés : 48   ignorés : 0   code de sortie : 0
Résultat : 48 réussis, 0 échec
Preuves : log …, captures …
Non testé : … (et pourquoi)` },
      traps: [
        'Croire le résumé sans regarder combien de tests ont réellement tourné.',
        'Des tests écrits par l’IA après coup, qui vérifient ce que le code fait plutôt que ce qui était demandé.',
        'Des contrôles tous verts sur un écran visiblement faux : il faut aussi regarder.',
      ],
      data: [
        'Compter, sommer, comparer : nombre de lignes, totaux des montants, clés distinctes, valeurs nulles, doublons.',
        'Réconcilier : faire tourner l’ancien et le nouveau flux sur la même période, puis expliquer chaque écart au-delà d’une tolérance écrite à l’avance.',
        'Des contrôles automatiques sur chaque table (unicité, non-nullité, valeurs attendues), lancés à chaque modification.',
        'Regarder aussi quelques lignes à l’œil : un total juste peut cacher des erreurs qui se compensent.',
      ],
      story: 'Mon jeu a plus de 800 tests de logique, plus des essais qui le pilotent au clavier et à la souris. Un jour, tout était vert, mais sur les captures un fauteuil flottait au-dessus du sol. Depuis, c’est écrit : un meuble en lévitation fait échouer l’essai, même si tout le reste passe.',
    },

    relecture: {
      why: 'Les tests attrapent ce qui casse. Ils n’attrapent pas le hors-sujet : une fonctionnalité correcte mais différente de la demande, un périmètre élargi sans prévenir, une règle métier mal comprise. Pour ça, il faut un humain qui connaît le besoin.',
      how: [
        '**Relire le diff, pas le résumé.** Le résumé dit ce que l’agent pense avoir fait ; le diff montre ce qu’il a fait.',
        '**Vérifier le périmètre** : des fichiers modifiés qui n’ont rien à voir ? Des tests supprimés ou assouplis ?',
        '**Chercher l’invention** : fonction, colonne ou option qui n’existe pas, valeur codée en dur, donnée de test oubliée.',
        '**Demander ce qui n’a pas été fait** : « liste ce que tu n’as pas pu vérifier ».',
        '**Essayer soi-même** quand c’est visible : je joue la fonctionnalité avant de passer la carte en *Validé*.',
        '**Regrouper ses retours** en un seul message précis, puis vérifier les points corrigés.',
      ],
      model: { title: 'Grille de relecture en deux minutes', text:
`[ ] Le diff correspond au ticket, et rien de plus.
[ ] Aucun test supprimé, désactivé ou assoupli.
[ ] Pas de secret, de chemin personnel ni de donnée réelle.
[ ] Pas de nom inventé (fonction, colonne, option).
[ ] Les cas limites du ticket sont traités.
[ ] Le compte rendu de test est chiffré et cohérent.
[ ] J’ai vu le résultat de mes yeux.` },
      traps: [
        'Valider parce que « ça a l’air propre » : l’IA écrit du code très propre, y compris quand il est faux.',
        'Relire seulement à la fin d’un énorme lot : à 2 000 lignes, on ne relit plus, on survole.',
        'Laisser l’IA cocher la dernière colonne.',
      ],
      data: [
        'Vérifier deux ou trois chiffres à la main contre une source connue : un tableau de bord existant, un ancien rapport.',
        'Faire valider les définitions par le métier : un indicateur juste techniquement peut être faux pour le métier.',
        'Relire le SQL généré comme celui d’un collègue : jointures, filtres de dates, doublons créés par une jointure.',
      ],
      story: 'Sur mon tableau, la dernière colonne s’appelle « Test humain validé ». Une carte n’y entre que quand j’ai moi-même joué et confirmé. L’IA peut aller jusqu’à « Test IA validé », jamais plus loin.',
    },

    commit: {
      why: 'Avec l’IA, on produit vite, donc on peut se tromper vite. Le commit est le point de sauvegarde : si le lot suivant casse tout, on revient au précédent en une commande. Le journal, lui, raconte au prochain lecteur, humain ou agent, ce qui a été fait et pourquoi.',
      how: [
        '**Un commit par lot validé**, avec un message qui dit quoi, pourquoi, et quels tests sont passés.',
        '**Le ticket dans le commit, le commit dans le ticket** : on remonte de l’un à l’autre.',
        '**Un lot inachevé peut être sauvegardé**, mais marqué clairement « WIP » : jamais présenté comme validé.',
        '**Une ligne au journal** du projet : date, ce qui a changé, ce qui a été vérifié, ce qui reste.',
        '**Jamais de réécriture de l’historique** ni de push forcé ; jamais de secret dans le dépôt.',
        '**La mise en ligne reste une décision humaine** : l’agent commite en local, je décide quand pousser et publier.',
      ],
      model: { title: 'Modèle de message de commit', text:
`feat(clients): signaler les doublons à l’import

Ticket : DATA-123
Pourquoi : 2 % de doublons faussaient le nombre de clients actifs.
Tests : 52/52 (unitaires), réconciliation sur mars : 0 écart
Limites : l’historique avant 2024 n’est pas retraité.` },
      traps: [
        'Un commit géant en fin de journée : impossible de revenir sur une seule erreur.',
        'Des messages « fix » ou « maj » : dans six mois, personne (ni l’IA) ne saura pourquoi.',
        'Des fichiers de test, des logs volumineux ou des secrets qui entrent dans le dépôt.',
      ],
      data: [
        'Versionner les requêtes, les modèles de transformation et la configuration des flux, comme du code.',
        'Chaque migration de schéma vient avec son retour arrière.',
        'Garder le lien commit, ticket et résultat de réconciliation : c’est la preuve en cas d’audit.',
      ],
      story: 'Le journal et la page d’état de mon jeu sont lus par les agents au début de chaque session : c’est leur mémoire. Une ligne par étape suffit pour reprendre là où le précédent s’est arrêté.',
    },
  },

  phrases: [
    'Avant de modifier quoi que ce soit, regarde l’état réel et dis-moi ce qui existe déjà.',
    'Ne touche qu’à ces fichiers : …',
    'S’il te manque une information, pose une seule question précise et avance sur le reste.',
    'Donne-moi le nombre de tests réellement exécutés, le code de sortie et le chemin du log.',
    'Liste ce que tu n’as pas fait ou pas pu vérifier.',
    'Propose d’abord un plan en cinq lignes ; attends mon feu vert avant tout ce qui est irréversible.',
    'Cette erreur est déjà arrivée : ajoute la règle au fichier de contexte.',
  ],
  keep: [
    'Les priorités et le choix des tickets.',
    'La validation finale : la dernière colonne, c’est moi.',
    'Tout ce qui est irréversible ou public : mise en ligne, publication, suppression, envoi.',
    'Les secrets et les accès.',
  ],
  start: [
    'Créer le fichier de règles à la racine du dépôt : cinq lignes de présentation, les interdits, la commande de test.',
    'Choisir le tableau et poser la règle : étiquette = feu vert, commentaires = consignes.',
    'Réécrire les trois prochains tickets avec un « Fini quand » vérifiable.',
    'Avoir une commande de test qui se lance en une ligne et donne un compte chiffré.',
    'Faire un premier lot petit, relu, commité. Ensuite, à chaque erreur répétée, une règle de plus.',
  ],
  closing: 'Si vous essayez une de ces idées, racontez-moi comment ça s’est passé !',
};

(function () {
  'use strict';
  const D = window.DEPART, G = window.GUIDE, C = window.Commun;
  const root = document.getElementById('guideRoot');
  const esc = C.esc;
  // **gras**, *italique*, `code` ; le texte est échappé d'abord.
  const fmt = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');
  const list = (items, tag) => '<' + (tag || 'ul') + '>' + items.map(t => '<li>' + fmt(t) + '</li>').join('') + '</' + (tag || 'ul') + '>';
  const models = [];

  function fiche(s, i) {
    const F = G.steps[s.key];
    const m = models.push(F.model.text) - 1;
    return '<article class="fiche" id="fiche-' + s.key + '" style="--c:' + C.COLORS[s.key] + '">' +
      '<header class="f-head">' + C.icon(s.key) + '<div><small>Règle ' + (i + 1) + ' sur ' + D.steps.length + ' · poste « ' + esc(s.tool) + ' »</small><h2>' + esc(s.title) + '</h2></div></header>' +
      '<div class="f-body">' +
        '<p class="f-rule">' + fmt(s.tip) + '</p>' +
        '<section class="f-sec"><h3>Pourquoi</h3><p>' + fmt(F.why) + '</p></section>' +
        '<section class="f-sec"><h3>Comment je fais</h3>' + list(F.how) + '</section>' +
        '<section class="f-model"><h3>' + esc(F.model.title) + '</h3><button class="copy" type="button" data-m="' + m + '">Copier</button><pre>' + esc(F.model.text) + '</pre></section>' +
        '<div class="f-duo"><section class="f-traps"><h3>Pièges à éviter</h3>' + list(F.traps) + '</section>' +
        '<section class="f-data"><h3>Pour une équipe data</h3>' + list(F.data) + '</section></div>' +
        '<p class="f-story"><b>Sur mon jeu</b> ' + fmt(F.story) + '</p>' +
      '</div></article>';
  }

  const links = D.links.filter(l => l.href).map(l => '<a href="' + esc(l.href) + '" target="_blank" rel="noopener">' + esc(l.label) + '</a>').join(' · ');
  root.innerHTML =
    '<header class="g-hero"><span class="stamp">5 minutes de lecture</span><h1>' + esc(G.title) + '</h1><p class="lead">' + fmt(G.lead) + '</p>' +
      '<h2 class="g-h">Comment je travaille</h2><ul class="g-how">' + G.how.map(t => '<li>' + fmt(t) + '</li>').join('') + '</ul>' +
      '<h2 class="g-h">La boucle</h2>' + C.chainHtml() + '<p class="hint">' + fmt(G.loop) + '</p></header>' +
    '<nav class="g-nav" aria-label="Les six règles">' + D.steps.map((s, i) => '<a href="#guide-' + s.key + '" title="' + esc(s.title) + '">' + C.icon(s.key) + '<span>' + (i + 1) + '. ' + esc(G.nav[s.key]) + '</span></a>').join('') + '</nav>' +
    D.steps.map(fiche).join('') +
    '<section class="g-box"><h2 class="g-h">Les phrases que je répète à l’IA</h2><ul class="g-phrases">' + G.phrases.map(t => '<li>« ' + fmt(t) + ' »</li>').join('') + '</ul></section>' +
    '<div class="f-duo"><section class="g-box"><h2 class="g-h">Ce que je ne délègue jamais</h2>' + list(G.keep) + '</section>' +
    '<section class="g-box"><h2 class="g-h">Pour démarrer en une demi-journée</h2>' + list(G.start, 'ol') + '</section></div>' +
    '<section class="g-box g-end"><p class="lead">' + fmt(G.closing) + '</p><p class="sig">' + esc(D.signature) + '</p>' + (links ? '<p>' + links + '</p>' : '') +
      '<div class="actions"><a class="btn main" href="#ticket">Rejouer le ticket</a><a class="btn pink" href="#usine">Visiter l’usine</a></div></section>';

  function copyText(text) {
    const fallback = () => {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove(); return ok;
    };
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(() => true, () => fallback());
    return Promise.resolve(fallback());
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('.copy'); if (!b) return;
    copyText(models[+b.dataset.m]).then(ok => {
      b.textContent = ok ? 'Copié ✓' : 'Sélectionnez le texte';
      clearTimeout(b._t); b._t = setTimeout(() => { b.textContent = 'Copier'; }, 1800);
    });
  });
})();
