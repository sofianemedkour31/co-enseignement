/* Fiche d'exemple : reprise fidèle du modèle « Les nombres en jeux » (séance 1). */
(function (root) {
  root.FICHE_EXEMPLE = {
    groupe: 'CP (3 groupes de 5)',
    theme: 'Les nombres en jeux',
    numero: '1', total: '19',
    date: '2026-11-20', dateDansCase: false,
    titre: 'Dénombrer, construire la dizaine',
    domaine: 'mathématiques – nombres',
    sequence: 'Construire le nombre en ateliers',
    duree: '45 min',
    modalite: 'ateliers',
    intervenants: 'la maîtresse\nle maître E',
    referents: [
      'Programme de mathématiques\ndu cycle 2\nBO n°41 du 31 octobre 2024',
      'Jouer avec les maths pour\ndévelopper\nles fonctions exécutives\nT. Rajotte, R. Dufour – Chenelière',
      'Pour enseigner les nombres, le\ncalcul\net la résolution de problèmes au\nCP\nGuide Éduscol',
    ],
    competencesCycle: [
      'Dénombrer une collection en utilisant des groupements par dizaines.',
      'Associer les différentes désignations d’un nombre (quantité, chiffres, mots, dizaines et unités).',
      'Comparer, ranger, placer les nombres sur une droite graduée.',
    ],
    coeurCible: 'Comprendre la dizaine et utiliser les nombres jusqu’à 100 dans des jeux.',
    competencesSpecifiques: [
      'Dénombrer en faisant des groupements par 10.',
      'Échanger 10 unités contre 1 dizaine.',
    ],
    competencesPeripheriques: [
      'Suivre les règles d’un jeu, attendre son tour.',
      'Contrôler son attention, inhiber une réponse trop rapide.',
      'Dire comment on a trouvé (verbaliser sa stratégie).',
      'Travailler en autonomie avec un jeu autocorrectif.',
    ],
    objectifsSeance: [
      'Échanger 10 citrouilles contre 1 cagette.',
      'Payer avec des billets de 10 et des pièces de 1.',
      'Reconnaître une quantité jusqu’à 10.',
    ],
    criteresReussite: [
      'J’ai réussi si j’échange 10 citrouilles contre 1 cagette.',
      'J’ai réussi si je dis mon nombre en dizaines et unités.',
    ],
    afficherCible: true,
    objectifsGroupes: [
      { groupe: 'Gr. 1', texte: 'réaliser l’atelier avec le matériel et l’aide de l’adulte (refait l’atelier de la maître E).' },
      { groupe: 'Gr. 2', texte: 'réaliser l’atelier en verbalisant sa stratégie.' },
      { groupe: 'Gr. 3', texte: 'réaliser l’atelier avec des nombres plus grands, aider un camarade.' },
    ],
    phases: [
      {
        titre: 'Enrôlement – mise en situation', organisation: 'classe entière', duree: '5 min',
        enseignant: [
          { type: 'action', texte: 'Accueil sur le tapis : présenter les 3 ateliers du jour et montrer le tableau des rotations.\nPremière séance : expliquer le fonctionnement des ateliers et le signal de rotation (minuteur). Les adultes observent (évaluation diagnostique).\nRotation 1 : Gr. 1 → maître E, Gr. 2 → maîtresse, Gr. 3 → autonomie.\nRotation 2 : Gr. 1 → maîtresse, Gr. 2 → autonomie, Gr. 3 → maître E.' },
        ],
        eleve: 'Écouter la présentation des ateliers.\nRepérer son groupe et son premier atelier.',
        materiel: 'Tableau des rotations.\nMinuteur.',
        compensation: 'photo de chaque jeu sur le tableau.\nétiquettes des groupes.',
      },
      {
        titre: 'Atelier avec le maître E – « 6trouilles – niveau 1 : la récolte des citrouilles »', organisation: 'groupe de 5', duree: '2 × 15 min',
        enseignant: [
          { type: 'action', texte: 'Présenter la piste, le dé de 1 à 4, la réserve de 5 citrouilles et les cagettes. Jouer un tour à voix haute.\nDès 10 citrouilles, on les échange contre 1 cagette. Case chevreuil : on saute un tour.' },
          { type: 'question', texte: '« Combien as-tu de citrouilles ?\nComment tu le sais sans tout recompter ? »' },
          { type: 'texte', texte: '**Observation diagnostique :** noter qui groupe par 10, qui compte un à un.' },
        ],
        eleve: 'Avancer, gagner des citrouilles, échanger 10 citrouilles contre 1 cagette.\nEn fin de partie : compter les cagettes puis les citrouilles et écrire le nombre sur l’ardoise (3 cagettes + 4 → 34).',
        materiel: 'Piste niveau 1.\nCitrouilles, cagettes.\nDé de 1 à 4, pions.\nArdoises, feutres.',
        compensation: 'compter les citrouilles une à une dans la cagette.\nbande numérique pour écrire le nombre.\nvariante : un élève distribue les citrouilles.',
      },
      {
        titre: 'Atelier avec la maîtresse – « La marchande »', organisation: 'groupe de 5', duree: '2 × 15 min',
        enseignant: [
          { type: 'action', texte: 'La maîtresse est la marchande. Les objets ont un prix (jusqu’à 20 €). Les élèves paient avec des pièces de 1 € et des billets de 10 €.\nPuis un élève devient marchand et vérifie le paiement.' },
          { type: 'question', texte: '« Comment payer 13 € avec le moins de pièces possible ? »' },
          { type: 'texte', texte: '**Observation diagnostique :** noter qui groupe par 10, qui compte un à un.' },
        ],
        eleve: 'Acheter un objet en donnant la bonne somme.\nUtiliser le billet de 10 € comme une dizaine.',
        materiel: 'Objets étiquetés (prix de 1 à 20 €).\nPièces de 1 € et billets de 10 € factices.',
        compensation: 'commencer avec des prix jusqu’à 10 €.\ncompter les pièces à voix haute avec l’adulte.',
      },
      {
        titre: 'Atelier en autonomie – « Dobble de 1 à 10 »', organisation: 'groupe de 5', duree: '2 × 15 min',
        enseignant: [
          { type: 'action', texte: 'Rappel de la règle en début d’atelier (règle en photo sur la table).\nLes élèves jouent seuls ; le maître E et la maîtresse passent observer entre deux consignes.' },
        ],
        eleve: 'Trouver le symbole commun aux deux cartes (même nombre, autre représentation) et le dire.',
        materiel: 'Jeu Dobble de 1 à 10.\nRègle en photo.',
        compensation: 'jouer d’abord en tour par tour, sans vitesse.\nun élève tuteur rappelle la règle.',
      },
      {
        titre: 'Consolidation – transfert', organisation: 'classe entière', duree: '5 min',
        enseignant: [
          { type: 'question', texte: '« Qu’est-ce que tu as appris aujourd’hui ? Quel atelier t’a aidé ? »\nUn élève de chaque groupe raconte un jeu.' },
          { type: 'action', texte: 'Annoncer la prochaine séance (ou les ateliers qui restent en classe).' },
        ],
        eleve: 'Dire ce que l’on a appris ou ce qui était difficile.',
        materiel: 'Tableau des rotations.',
        compensation: 'amorce : « J’ai appris que… »',
      },
    ],
    observation: '',
    notes: '',
  };
})(typeof self !== 'undefined' ? self : this);
