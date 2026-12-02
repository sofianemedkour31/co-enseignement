/* =====================================================================
   trames.js — configurations de co-enseignement et trames de séance
   Sources : Tremblay, « Le coenseignement en inclusion scolaire : un mariage
   naturel » (d'après Friend et Cook, 2007) ; Tremblay et Toullec-Théry (2020).
   Chaque trame répartit les rôles entre E1 (enseignant·e de la classe,
   1er intervenant) et E2 (2e intervenant : coordonnateur ULIS, maître E…).
   ===================================================================== */
(function (root) {
  'use strict';

  const CONFIGS = {
    'un-enseigne-un-observe': {
      nom: 'Un enseigne, l’autre observe',
      def: 'Un adulte prend l’activité en charge ; l’autre observe des élèves ciblés (ou son collègue). La gestion du groupe est partagée.',
      usage: 'En début de collaboration ou de séquence, pour un diagnostic : peu de planification commune.',
      vigilance: 'Risque de hiérarchie entre adultes : alterner les rôles d’une séance à l’autre. Définir avant la séance ce que l’on observe et comment.',
    },
    'un-enseigne-un-aide': {
      nom: 'Un enseigne, l’autre apporte un soutien',
      def: 'Un adulte conduit l’activité pour toute la classe ; l’autre circule, apporte un soutien individuel et les adaptations prévues.',
      usage: 'Avec parcimonie : simple à mettre en place, mais peu exigeant en planification commune.',
      vigilance: 'Éviter qu’un adulte domine l’autre et que les élèves deviennent dépendants de l’adulte « assistant » : partager les rôles, viser le désétayage.',
    },
    'parallele': {
      nom: 'Enseignement parallèle',
      def: 'La classe est divisée en deux groupes, chacun pris en charge par un adulte : même contenu, méthodes qui peuvent différer.',
      usage: 'Pas pour les premières phases d’un apprentissage : il faut d’abord connaître les besoins, représentations et erreurs des élèves.',
      vigilance: 'Composer les groupes selon l’objectif et les faire varier ; prévoir une mise en commun.',
    },
    'ateliers': {
      nom: 'Enseignement en ateliers',
      def: 'Les adultes se partagent planification, enseignement et gestion du groupe ; les élèves circulent entre ateliers selon un parcours fixé à l’avance.',
      usage: 'Ratio plus favorable et variété d’expériences ; rassurant pour un binôme qui débute.',
      vigilance: 'Préparation supplémentaire, bruit, gestion du temps : répartir clairement le travail et fixer l’ordre de passage.',
    },
    'alternatif': {
      nom: 'Enseignement alternatif',
      def: 'La majorité des élèves reste en grand groupe ; quelques-uns travaillent en petit groupe (préapprentissage, remédiation, enrichissement).',
      usage: 'Soutien supplémentaire et individualisé pour des élèves aux besoins différents.',
      vigilance: 'Ne pas toujours mettre à part les mêmes élèves ; l’adulte spécialisé ne doit pas être perçu comme un simple assistant.',
    },
    'tandem': {
      nom: 'Enseignement partagé (en tandem)',
      def: 'Les deux adultes partagent planification, enseignement et gestion du groupe, et échangent fréquemment leurs rôles.',
      usage: 'Très enrichissant, favorise l’essai de techniques nouvelles et une responsabilité réellement partagée.',
      vigilance: 'Exige le plus haut degré de collaboration et de confiance : à réserver à un binôme déjà rodé.',
    },
  };
  const SOURCE = 'Tremblay, d’après Friend et Cook (2007) ; Tremblay et Toullec-Théry (2020).';

  const ph = (titre, organisation, duree, enseignant, eleve = '', materiel = '', compensation = '') =>
    ({ titre, organisation, duree, enseignant, eleve, materiel, compensation });
  const A = texte => ({ type: 'action', texte });
  const Q = texte => ({ type: 'question', texte });
  const T = texte => ({ type: 'texte', texte });

  /**
   * Phases types d'une configuration.
   * ctx : { E1, E2, rappel (séance > 1), rotations: [lignes], postes: [..], taille, nbRot, dureeRot }
   */
  function construire(code, ctx) {
    const c = Object.assign({ E1: 'l’enseignant·e de la classe', E2: 'le coordonnateur ULIS', rappel: false, rotations: null, postes: [], taille: '', nbRot: 2, dureeRot: 15 }, ctx || {});
    const { E1, E2 } = c;
    const maj = s => s.charAt(0).toUpperCase() + s.slice(1);
    const rappel = c.rappel ? 'Rappeler ce qui a été appris à la séance précédente.\n' : '';
    const grp = c.taille ? `groupe de ${c.taille}` : 'groupe';
    const bilan = (qui) => ph('Consolidation – transfert', 'classe entière', '5 min',
      [Q('« Qu’est-ce que tu as appris aujourd’hui ? Qu’est-ce qui t’a aidé ? »'), A(qui)],
      'Dire ce que l’on a appris ou ce qui était difficile.', '', 'amorce : « J’ai appris que… »');

    switch (code) {
      case 'un-enseigne-un-observe':
        return [
          ph('Enrôlement – mise en situation', 'classe entière', '5 min',
            [A(`${rappel}${maj(E1)} présente l’objectif et la tâche.`), T(`**${maj(E2)} :** se place pour observer les élèves ciblés.`)],
            'Écouter, reformuler la consigne.'),
          ph(`Activité – ${E1} enseigne, ${E2} observe`, 'classe entière', '25 min',
            [A(`${maj(E1)} conduit l’activité pour toute la classe.`), T(`**Observation (${E2}) :** élèves ciblés : … ; observables : … ; outil : grille d’observation.`)],
            '', 'Grille d’observation (critères fixés ensemble avant la séance).'),
          ph('Consolidation – transfert', 'classe entière', '5 min',
            [Q('« Qu’est-ce que tu as appris aujourd’hui ? »'), T(`**Après la séance :** ${E1} et ${E2} analysent ensemble les observations et décident des ajustements (et des rôles de la prochaine séance).`)],
            'Dire ce que l’on a appris.'),
        ];
      case 'un-enseigne-un-aide':
        return [
          ph('Enrôlement – mise en situation', 'classe entière', '5 min',
            [A(`${rappel}${maj(E1)} présente l’objectif et la tâche.`), T(`**${maj(E2)} :** repère les élèves à soutenir en priorité.`)],
            'Écouter, reformuler la consigne.'),
          ph(`Activité – ${E1} enseigne, ${E2} apporte un soutien`, 'classe entière', '25 min',
            [A(`${maj(E1)} conduit l’activité pour toute la classe.`), T(`**Soutien (${E2}) :** circule, reformule la consigne, propose les adaptations prévues ; laisse l’élève essayer seul avant d’intervenir.`)],
            '', '', `étayage individuel par ${E2}.\nsupports d’aide à disposition (affichage, matériel).`),
          bilan('Inverser les rôles lors d’une prochaine séance.'),
        ];
      case 'parallele':
        return [
          ph('Enrôlement – mise en situation', 'classe entière', '5 min',
            [A(`${rappel}${maj(E1)} et ${E2} présentent ensemble l’objectif, puis la classe se répartit en deux groupes.`)],
            'Rejoindre son groupe.'),
          ph(`Enseignement parallèle – groupe A avec ${E1}`, 'demi-classe', '20 min',
            [A(`Même objectif et même contenu que le groupe B. Démarche de ${E1} : …`)]),
          ph(`Enseignement parallèle – groupe B avec ${E2}`, 'demi-classe', '20 min',
            [A(`Même objectif et même contenu que le groupe A. Démarche de ${E2} : …`)]),
          ph('Mise en commun – consolidation', 'classe entière', '5 min',
            [A('Chaque groupe présente sa démarche ; on compare.'), Q('« Qu’avez-vous fait de pareil, de différent ? »')],
            'Expliquer la démarche de son groupe.'),
        ];
      case 'ateliers': {
        const postes = c.postes && c.postes.length >= 2 ? c.postes : [E1, E2, 'autonomie'];
        const duree = c.nbRot > 1 ? `${c.nbRot} × ${c.dureeRot} min` : `${c.dureeRot} min`;
        const enrol = ph('Enrôlement – mise en situation', 'classe entière', '5 min',
          [A(`${rappel}Présenter les ateliers du jour et montrer le tableau des rotations.`)],
          'Repérer son groupe et son premier atelier.', 'Tableau des rotations.\nMinuteur.', 'photo de chaque atelier sur le tableau.');
        if (c.rotations && c.rotations.length) enrol.enseignant.push(T(c.rotations.join('\n')));
        const ateliers = postes.map(p => p === 'autonomie'
          ? ph('Atelier en autonomie – « … »', grp, duree, [A('Rappel de la règle en début d’atelier ; les adultes passent observer entre deux consignes.')], '', '', 'consignes en pictogrammes.\nmatériel autocorrectif.')
          : ph(`Atelier avec ${p} – « … »`, grp, duree, [A(`${maj(p)} présente et anime l’atelier.`)]));
        return [enrol, ...ateliers, bilan('Annoncer la prochaine séance (ateliers restants).')];
      }
      case 'alternatif':
        return [
          ph('Enrôlement – mise en situation', 'classe entière', '5 min',
            [A(`${rappel}${maj(E1)} présente l’objectif ; ${E2} annonce le travail du petit groupe.`)]),
          ph(`Grand groupe avec ${E1}`, 'grand groupe', '20 min', [A(`${maj(E1)} conduit l’activité avec le grand groupe.`)]),
          ph(`Petit groupe avec ${E2} – préapprentissage / remédiation`, 'petit groupe', '20 min',
            [A(`${maj(E2)} reprend ou anticipe la notion avec du matériel.`), T('**Élèves concernés :** … (composition qui varie d’une séance à l’autre).')]),
          bilan(`Le petit groupe montre ce qu’il a réussi ; ${E1} et ${E2} font le point.`),
        ];
      case 'tandem':
        return [
          ph('Enrôlement à deux voix – mise en situation', 'classe entière', '5 min',
            [A(`${rappel}${maj(E1)} et ${E2} présentent ensemble l’objectif (dialogue).`)]),
          ph('Modelage à deux voix', 'classe entière', '10 min',
            [A(`${maj(E1)} réalise la tâche en pensant à voix haute ; ${E2} questionne, joue l’élève qui hésite ou se trompe.`), Q('« Comment savez-vous que c’est juste ? »')],
            'Observer, repérer les étapes.'),
          ph('Pratique guidée – rôles alternés', 'classe entière ou binômes', '20 min',
            [A(`${maj(E1)} et ${E2} interviennent tour à tour auprès des élèves puis échangent leurs rôles.`)]),
          bilan(`${maj(E1)} et ${E2} concluent ensemble.`),
        ];
      default:
        return [
          ph('Enrôlement – mise en situation', 'classe entière', '5 min', [A(rappel.trim())]),
          ph('Découverte – recherche', 'classe entière', '', [A('')]),
          ph('Mise en commun – institutionnalisation', 'classe entière', '', [A('')]),
          bilan(''),
        ];
    }
  }

  root.Trames = { CONFIGS, SOURCE, construire };
})(typeof self !== 'undefined' ? self : this);
