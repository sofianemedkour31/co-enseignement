# Fiches de séance · co-enseignement (ULIS)

Saisie rapide de fiches de préparation de séance en co-enseignement, aide à la rédaction par l'API Albert, export PDF **au format du modèle** « séance en co-enseignement » (page 1 : bandeau, référents, compétences, cœur de cible ; pages suivantes : tableau du déroulement ; Observation / Notes).

Même architecture que les applis PPI et GEVA-Sco : fichiers statiques sans compilation + relais Vercel `api/albert.js` (même clé, mêmes variables).

## Deux façons de l’utiliser

- **Artifact Claude** (recommandé) : l’aide à la rédaction passe par Claude (aucune clé, aucun relais), la dictée est intégrée, les fiches sont enregistrées dans votre compte Claude (privées, sur tous vos appareils). Installable comme application (menu de l’artifact › « Install as app ») : l’impression PDF y est directe. Dans le panneau de Claude, l’impression passe par un fichier .html à ouvrir.
- **Site Vercel** : relais Albert (`api/`), stockage dans le navigateur, impression du navigateur.

Le même code détecte l’environnement (`plateforme.js`).

## Contenu

| Fichier | Rôle |
|---|---|
| `index.html` | Interface (aucune compilation) |
| `plateforme.js` | Détection du site web ou de l'environnement intégré |
| `app.js` | Logique : fiches, sections, rotations, Albert, sauvegardes |
| `fiche-render.js` + `fiche.css` | Rendu de la fiche, identique pour l'aperçu et le PDF |
| `trames.js` | Configurations de co-enseignement (Tremblay) et trames de séance |
| `programmes.js` | Objectifs des programmes officiels CP → CM2 |
| `exemple.js` | Fiche d'exemple « Les nombres en jeux » (reprise du modèle) |
| `assets/` | Pictogrammes et schéma « cœur de cible » extraits du modèle fourni |
| `fonts/` | Polices de repli (Carlito ≈ Calibri, Adventor ≈ Century Gothic) |
| `dictee.js` | Dictée vocale (micro → WAV → transcription Albert) |
| `api/albert.js` | Relais Vercel vers Albert (la clé ne quitte pas le serveur) |
| `api/transcription.js` | Relais de dictée (audio → texte, rien n’est conservé) |

## Déploiement Vercel

1. Pousser le contenu de ce dossier à la racine du dépôt GitHub, puis importer le dépôt dans Vercel : projet **sans framework** (« Other »), Root Directory `./`, aucune commande de build, Output Directory `.`. Le fichier `vercel.json` fixe ces réglages et donne jusqu'à cinq minutes au relais de rédaction et deux minutes à la dictée, en région Paris (`cdg1`). Node.js 24 est déclaré dans `package.json`. Aucune dépendance npm n'est nécessaire.
2. Variables d'environnement : `ALBERT_API_KEY` (obligatoire, la même que pour PPI / GEVA-Sco), `ALBERT_MODEL` (`gemma-4-31b-it` par défaut, configuré en production pour la rédaction), `ALBERT_ASR_MODEL` (facultatif : modèle de dictée, sinon le premier disponible), `APP_TOKEN` (facultatif : saisir le même jeton dans ⋯ › Paramètres). Un modèle explicitement configuré n'est jamais remplacé silencieusement par un autre modèle.
3. Ouvrir l'URL, puis ⋯ › Paramètres › Tester la connexion.

### Où mettre la clé Albert

Dans Vercel : **projet co-enseignement → Settings → Environment Variables → Add Environment Variable**.
Nom : `ALBERT_API_KEY`. Valeur : votre clé Albert. Sélectionner **Production** et, si nécessaire, **Preview** ; marquer la valeur comme sensible. Après l'ajout ou la modification, relancer le déploiement (**Deployments → Redeploy**).

La clé est lue uniquement par les fichiers `api/`. Ne pas la mettre dans GitHub, dans `app.js`, dans une variable publique ni dans le champ « Jeton d'accès » de l'application : ce champ correspond uniquement à `APP_TOKEN`. Pour réserver l'usage des relais à vos collègues, définir aussi `APP_TOKEN` sur Vercel et leur communiquer ce jeton à saisir dans ⋯ › Paramètres. Sans `APP_TOKEN`, les relais sont accessibles à toute personne connaissant l'URL.

Pour développer avec les relais : copier `.env.example` vers `.env.local`, y renseigner la clé puis lancer `npx vercel dev` après avoir relié le bon projet. `.env.local` et `.vercel/` sont exclus de Git. Les fiches restent dans le navigateur ; aucun service de base de données n'est requis.

### Vérifications avant publication

Avec Node.js 24 : `npm ci`, `npm run check`, puis `npm test`. Les tests des relais utilisent des réponses Albert simulées : une vraie clé et « Tester la connexion » sont nécessaires pour confirmer l'accès au compte Albert et à ses modèles. La dictée nécessite aussi l'autorisation du microphone et un essai audio réel.

En local : `npx serve .` — saisie, aperçu et PDF fonctionnent ; l'aide Albert nécessite le relais.

## Raisonnement approfondi avec Gemma

Sur Vercel, les plans et réajustements de séquence, les fiches complètes, les séances suivantes, les adaptations de configuration, les phases et les objectifs par groupe activent automatiquement le mode `Thinking` de Gemma (`chat_template_kwargs.enable_thinking`). Les petites propositions, reformulations et recherches dans le catalogue des programmes gardent le mode rapide.

Le relais ajoute 8 192 tokens au budget de réponse des demandes approfondies et leur accorde jusqu'à quatre minutes par appel Albert (fonction Vercel : cinq minutes). L'application affiche uniquement la réponse finale, jamais le raisonnement intermédiaire. Les journaux du relais contiennent seulement le modèle, le mode et les compteurs d'utilisation disponibles, sans consignes ni contenu des fiches.

## Co-enseignement (repères de Tremblay)

Six configurations, d’après Tremblay (« Le coenseignement en inclusion scolaire : un mariage naturel », d’après Friend et Cook, 2007 ; Tremblay et Toullec-Théry, 2020) : un enseigne / l’autre observe ; un enseigne / l’autre apporte un soutien ; enseignement parallèle ; en ateliers ; alternatif ; partagé (en tandem). Pour chacune (`trames.js`) : définition, quand l’utiliser, points de vigilance et **trame de séance par défaut** (phases, organisation, rôle de E1 = 1er intervenant et de E2 = 2e intervenant).

- Dans une fiche (Déroulement) : choisir la configuration → « Appliquer la trame type » ou « ✨ Adapter le contenu actuel » (Albert redistribue le contenu existant selon la trame). Une fiche encore vide reçoit la trame automatiquement.
- Dans une séquence : cocher les configurations prévues (et, si besoin, la répartition souhaitée) ; le plan proposé n’utilise que celles-ci. Chaque ligne du plan peut ensuite changer de configuration ; si sa fiche existe déjà, « ↻ Adapter la fiche » la réorganise (trame vide ou ✨ en gardant le contenu).

## Programmes officiels (`programmes.js`)

821 objectifs d’apprentissage de français et de mathématiques, du CP au CM2 (cycle 2 : BO n° 41 du 31 octobre 2024 ; cycle 3 : BO n° 16 du 17 avril 2025, sans la 6e), extraits des PDF officiels.
- « 📖 Programmes » (compétences du cycle, objectifs de la séance, cadre de séquence) : recherche et ajout en un clic, avec la formulation exacte.
- Filtre de cycle : le niveau indiqué dans « Groupe » (CP… CM2) limite la liste au cycle concerné (cycle 2 : CP-CE2 ; cycle 3 : CM1-CM2).
- « ✨ Trouver dans les programmes » : Albert choisit, parmi la liste filtrée, les objectifs que mobilisent vos objectifs de séance (il ne peut rien inventer : seuls des identifiants de la liste sont acceptés).

## Gagner du temps

- **Bibliothèque** : ☆ dans l’en-tête d’une phase l’enregistre (atelier, rituel d’enrôlement, bilan) ; « 📚 Bibliothèque » l’insère dans n’importe quelle fiche, à la position choisie (par défaut avant la consolidation). Incluse dans la sauvegarde .json.
- **Dictée** : 🎤 dans chaque zone de texte (2 minutes maximum par prise). Le texte s’insère au curseur. L’audio part vers Albert sans pseudonymisation : éviter d’y prononcer les noms de famille.
- **Séance suivante** : la copie simple poursuit les rotations (chaque groupe commence par l’atelier qu’il n’a pas encore fait). La version ✨ fait en plus progresser objectifs, ateliers et étayages à partir de l’observation et des notes de la séance (menu Nouvelle, ou section Observation et notes), avec la liste de ce qui change avant validation.

## Séquences (onglet « Séquence »)

1. **Cadre** saisi une fois : thème, séquence, groupe, domaine, durée, cœur de cible, compétences du cycle, référents, intervenants, postes des ateliers et nombre de rotations, intentions en vrac.
2. **Plan** : « ✨ Proposer le plan » (progression, ce qui évolue, forme de co-enseignement par séance parmi les six), à corriger ligne par ligne. Les rotations sont calculées par l’appli sur toute la séquence. « ⤓ Imprimer le plan » pour en discuter avec l’enseignant de la classe de référence.
3. **Fiches à la demande** : « ✨ Préparer » (Albert s’appuie sur le plan, la fiche précédente, ses observations et les ateliers de la bibliothèque cités) ou « Fiche vide » (squelette selon la forme de co-enseignement). Chaque fiche hérite du cadre.
4. **En cours de route** : « ✨ Réajuster les séances à venir » à partir des observations ; « Appliquer le cadre aux fiches » après une modification du cadre. Depuis une fiche de la séquence, « Séance suivante » prend la ligne suivante du plan.

## Export PDF

Bouton **Exporter en PDF** (ou Ctrl+P) → « Enregistrer au format PDF », A4 paysage, décocher « En-têtes et pieds de page ».
- Le déroulement commence toujours en page 2, comme dans le modèle.
- Si la page 1 déborde, elle est réduite automatiquement (jusqu'à 70 %) pour tenir sur une feuille.
- Par défaut une phase n'est jamais coupée entre deux pages (Paramètres pour couper les lignes comme Word).
- Rendu exact du modèle avec Calibri / Century Gothic (Windows + Office) ; sinon polices de repli embarquées, très proches.

## Données

- Stockage dans le navigateur (localStorage). ⋯ › Sauvegarder toutes les fiches (.json) / Importer. Une fiche seule peut s'exporter en .json pour un collègue.
- Prénoms à masquer (Paramètres) : remplacés par « ÉlèveA », « ÉlèveB »… avant tout envoi à Albert, rétablis dans la réponse.
- Les champs « non imprimé » (intervenants, modalité, notes rapides) ne sortent pas dans le PDF.

## Pictogrammes

Les pictogrammes et le schéma « cœur de cible » (d'après H. Benoit) proviennent du modèle Word fourni. Si l'appli est partagée hors de l'école, vérifier la licence d'origine des pictogrammes (attribution éventuelle).
