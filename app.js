/* =====================================================================
   Fiches de séance en co-enseignement — application (vanilla JS, sans build)
   Stockage local (localStorage), sauvegarde .json, export PDF par impression,
   aide à la rédaction par l'API Albert via le relais /api/albert.
   ===================================================================== */
(function () {
  'use strict';
  const { render: renderFiche, renderPlan, esc, md, lines, titreSeance } = window.FicheRender;

  /* ------------------------------------------------------------------ *
   *  Données
   * ------------------------------------------------------------------ */
  const LS = 'coens.fiches.v1';
  const LIST_KEYS = ['competencesCycle', 'competencesSpecifiques', 'competencesPeripheriques', 'objectifsSeance', 'criteresReussite'];
  const PHASE_LIST_KEYS = ['eleve', 'materiel', 'compensation'];
  const REFS_DEFAUT = [
    'Programme de mathématiques\ndu cycle 2\nBO n°41 du 31 octobre 2024',
    'Programme de français\ndu cycle 2\nBO n°41 du 31 octobre 2024',
  ];
  const TITRES_PHASE = [
    'Enrôlement – mise en situation', 'Découverte – recherche', 'Mise en commun – institutionnalisation',
    'Entraînement', 'Atelier avec … – « … »', 'Atelier en autonomie – « … »', 'Consolidation – transfert', 'Bilan – métacognition',
  ];
  const ORGAS = ['classe entière', 'demi-classe', 'groupe de 5', 'groupes de besoin', 'binômes', 'individuel'];
  const DUREES = ['5 min', '10 min', '15 min', '20 min', '2 × 15 min', '3 × 10 min'];
  const MODALITES = [
    ['', '—'],
    ['ateliers', 'Ateliers (rotation des groupes)'],
    ['un-enseigne-un-observe', 'Un enseigne, l’autre observe'],
    ['un-enseigne-un-aide', 'Un enseigne, l’autre aide'],
    ['parallele', 'Enseignement en parallèle'],
    ['alternatif', 'Enseignement alternatif (petit groupe de besoin)'],
    ['tandem', 'Enseignement en tandem'],
  ];

  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const clone = o => JSON.parse(JSON.stringify(o));
  const asText = v => Array.isArray(v) ? v.map(x => String(x).trim()).filter(Boolean).join('\n') : (v == null ? '' : String(v));

  function phase(titre = '', organisation = '', duree = '') {
    return { id: uid(), titre, organisation, duree, enseignant: [{ type: 'action', texte: '' }], eleve: '', materiel: '', compensation: '', ouvert: true };
  }

  function ficheVierge() {
    return normalize({
      groupe: '', theme: '', numero: '1', total: '', date: '', dateDansCase: false, titre: '',
      domaine: '', sequence: '', duree: '', modalite: '', intervenants: db.settings.intervenants || '',
      referents: [], competencesCycle: '', coeurCible: '', competencesSpecifiques: '', competencesPeripheriques: '',
      objectifsSeance: '', criteresReussite: '', afficherCible: true,
      objectifsGroupes: [{ groupe: 'Gr. 1', texte: '' }, { groupe: 'Gr. 2', texte: '' }, { groupe: 'Gr. 3', texte: '' }],
      phases: [phase('Enrôlement – mise en situation', 'classe entière', '5 min'), phase('Consolidation – transfert', 'classe entière', '5 min')],
      observation: '', notes: '', notesRapides: '',
    });
  }

  function normalize(f) {
    f = f || {};
    f.id = f.id || uid();
    f.createdAt = f.createdAt || Date.now();
    f.updatedAt = f.updatedAt || Date.now();
    ['groupe', 'theme', 'numero', 'total', 'date', 'titre', 'domaine', 'sequence', 'duree', 'modalite', 'coeurCible', 'observation', 'notes', 'notesRapides']
      .forEach(k => { f[k] = f[k] == null ? '' : String(f[k]); });
    f.intervenants = asText(f.intervenants);
    LIST_KEYS.forEach(k => { f[k] = asText(f[k]); });
    f.referents = Array.isArray(f.referents) ? f.referents.map(String) : (f.referents ? [String(f.referents)] : []);
    f.afficherCible = f.afficherCible !== false;
    f.dateDansCase = !!f.dateDansCase;
    f.objectifsGroupes = Array.isArray(f.objectifsGroupes) ? f.objectifsGroupes.map(g => ({ groupe: String(g.groupe || ''), texte: String(g.texte || '') })) : [];
    f.phases = (Array.isArray(f.phases) ? f.phases : []).map(p => {
      const q = Object.assign(phase(), p);
      q.id = p.id || uid();
      PHASE_LIST_KEYS.forEach(k => { q[k] = asText(q[k]); });
      q.enseignant = (Array.isArray(p.enseignant) ? p.enseignant : (p.enseignant ? [{ type: 'action', texte: String(p.enseignant) }] : []))
        .map(b => ({ type: ['action', 'question', 'texte'].includes(b.type) ? b.type : 'texte', texte: String(b.texte || '') }));
      if (q.ouvert === undefined) q.ouvert = true;
      return q;
    });
    return f;
  }

  function load() {
    try { return JSON.parse(localStorage.getItem(LS)); } catch (e) { return null; }
  }
  let db = load() || { fiches: [], currentId: null, settings: {} };
  db.settings = Object.assign({ relay: '/api/albert', relayAudio: '/api/transcription', token: '', masques: '', phasesEntieres: true, intervenants: 'la maîtresse\nle coordonnateur ULIS' }, db.settings || {});
  db.fiches = (db.fiches || []).map(normalize);
  db.biblio = Array.isArray(db.biblio) ? db.biblio : [];
  if (!db.fiches.length && !db.exempleVu) {
    const ex = normalize(clone(window.FICHE_EXEMPLE));
    ex.exemple = true;
    db.fiches.push(ex); db.currentId = ex.id; db.exempleVu = true;
  }
  if (!db.fiches.some(f => f.id === db.currentId)) db.currentId = db.fiches[0] ? db.fiches[0].id : null;

  let saveTimer = null;
  function save(now) {
    clearTimeout(saveTimer);
    const doit = () => {
      try { localStorage.setItem(LS, JSON.stringify(db)); }
      catch (e) { toast('Enregistrement local impossible : ' + e.message); }
    };
    if (now) doit(); else saveTimer = setTimeout(doit, 300);
  }
  window.addEventListener('beforeunload', () => save(true));

  const cur = () => db.fiches.find(f => f.id === db.currentId) || null;
  function touch() { const f = cur(); if (f) { f.updatedAt = Date.now(); delete f.exemple; } save(); }

  /* ------------------------------------------------------------------ *
   *  État d'interface
   * ------------------------------------------------------------------ */
  const SECTIONS = [
    { id: 'entete', label: 'En-tête de la fiche' },
    { id: 'referents', label: 'Référents théoriques' },
    { id: 'objectifs', label: 'Compétences et objectifs' },
    { id: 'groupes', label: 'Objectifs par groupe' },
    { id: 'deroule', label: 'Déroulement' },
    { id: 'observation', label: 'Observation et notes' },
  ];
  let section = 'entete';
  let vue = 'saisie';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const main = $('#main');

  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), 2600);
  }

  /* ------------------------------------------------------------------ *
   *  Rendu : barre du haut, navigation, sections
   * ------------------------------------------------------------------ */
  function libelleFiche(f) {
    const t = [f.theme || 'Sans thème', `Séance ${f.numero || '?'}`].join(' — ');
    return (f.exemple ? '[exemple] ' : '') + t + (f.titre ? ` : ${f.titre}` : '');
  }
  function renderChoix() {
    const sel = $('#choix-fiche');
    const tri = db.fiches.slice().sort((a, b) =>
      (a.theme || '').localeCompare(b.theme || '', 'fr') || (parseFloat(a.numero) || 0) - (parseFloat(b.numero) || 0) || a.createdAt - b.createdAt);
    sel.innerHTML = tri.length ? tri.map(f => `<option value="${esc(f.id)}" ${f.id === db.currentId ? 'selected' : ''}>${esc(libelleFiche(f))}</option>`).join('')
      : '<option>Aucune fiche</option>';
    sel.disabled = !tri.length;
  }

  function sectionOk(id, f) {
    switch (id) {
      case 'entete': return !!(f.theme.trim() && f.titre.trim() && f.domaine.trim());
      case 'referents': return f.referents.some(r => r.trim());
      case 'objectifs': return !!(f.coeurCible.trim() && lines(f.competencesSpecifiques).length && lines(f.criteresReussite).length);
      case 'groupes': return f.objectifsGroupes.some(g => g.texte.trim());
      case 'deroule': return f.phases.length > 0 && f.phases.every(p => p.enseignant.some(b => b.texte.trim()));
      default: return false;
    }
  }
  function renderNav() {
    const f = cur();
    $('#nav').innerHTML = `
      <h2>Sections</h2>
      ${seqDe(f) ? `<button class="btn petit" data-act="vue-sequence" style="margin:0 8px 12px;white-space:normal;text-align:left;width:calc(100% - 16px);${vue === 'sequence' ? 'background:var(--bleu-pale)' : ''}">↩ Plan : ${esc(seqDe(f).nom || 'séquence')} (${esc(f.numero)}/${seqDe(f).plan.length})</button>` : ''}
      <ol>${SECTIONS.map(s => `<li><button data-section="${s.id}" class="${s.id === section && vue === 'saisie' ? 'on' : ''} ${f && sectionOk(s.id, f) ? 'ok' : ''}">${s.label}</button></li>`).join('')}</ol>
      <p class="aide">Mise en forme : <b>**gras**</b> dans tous les champs.<br>Listes : une ligne = un tiret.<br>Les champs marqués <span class="pastille np">non imprimé</span> servent seulement à la préparation et à Albert.</p>`;
  }

  function champ(label, key, f, opts = {}) {
    const v = esc(f[key] || '');
    const aide = opts.aide ? `<small>${opts.aide}</small>` : '';
    const np = opts.np ? ' <span class="pastille np">non imprimé</span>' : '';
    let input;
    if (opts.area) input = `<textarea data-f="${key}" rows="${opts.rows || 3}" placeholder="${esc(opts.ph || '')}">${v}</textarea>`;
    else if (opts.select) input = `<select data-f="${key}">${opts.select.map(([val, lab]) => `<option value="${esc(val)}" ${val === f[key] ? 'selected' : ''}>${esc(lab)}</option>`).join('')}</select>`;
    else input = `<input type="${opts.type || 'text'}" data-f="${key}" value="${v}" placeholder="${esc(opts.ph || '')}" ${opts.list ? `list="${opts.list}"` : ''}>`;
    return `<label class="champ ${opts.c || 'c6'}">${label}${np}${aide}${input}</label>`;
  }
  const btnIA = (act, label, extra = '') => `<button class="btn ia petit" data-ai="${act}" ${extra}>✨ ${label}</button>`;

  function renderMain() {
    const f = cur();
    renderChoix(); renderNav();
    $('#vue-saisie').classList.toggle('on', vue === 'saisie');
    $('#vue-apercu').classList.toggle('on', vue === 'apercu');
    $('#vue-sequence').classList.toggle('on', vue === 'sequence');
    if (vue === 'sequence') return renderSequence();
    if (!f) {
      main.innerHTML = `<div class="vide"><p>Aucune fiche pour l’instant.</p><p><button class="btn plein" data-act="nouvelle-vierge">Créer une fiche</button> <button class="btn ia" data-act="depuis-notes">✨ Depuis mes notes</button></p></div>`;
      return;
    }
    if (vue === 'apercu') return renderApercu(f);
    if (vue === 'sequence') return renderSequence();
    const s = SECTIONS.find(x => x.id === section);
    let h = `<select class="nav-mobile" aria-label="Section">${SECTIONS.map(x => `<option value="${x.id}" ${x.id === section ? 'selected' : ''}>${x.label}</option>`).join('')}</select><h1>${s.label}</h1><p class="sous">${esc(titreSeance(f))}${f.theme ? ' · ' + esc(f.theme) : ''}</p>`;
    h += ({ entete: secEntete, referents: secReferents, objectifs: secObjectifs, groupes: secGroupes, deroule: secDeroule, observation: secObservation })[section](f);
    main.innerHTML = h + datalists();
    Dictee.equiper(main);
    $$('textarea', main).forEach(autoHauteur);
  }
  function autoHauteur(t) { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, 600) + 'px'; }

  function datalists() {
    const inter = lines(cur() ? cur().intervenants : '').concat(['autonomie']);
    return `<datalist id="dl-titres">${TITRES_PHASE.map(t => `<option value="${esc(t)}">`).join('')}</datalist>
      <datalist id="dl-orgas">${ORGAS.map(t => `<option value="${esc(t)}">`).join('')}</datalist>
      <datalist id="dl-durees">${DUREES.map(t => `<option value="${esc(t)}">`).join('')}</datalist>
      <datalist id="dl-inter">${inter.map(t => `<option value="${esc(t)}">`).join('')}</datalist>`;
  }

  function secEntete(f) {
    return `<div class="carte"><h3>Bandeau</h3><div class="grille">
      ${champ('Groupe', 'groupe', f, { c: 'c4', ph: 'CP (3 groupes de 5)' })}
      ${champ('Thème / projet (ligne 1 du titre)', 'theme', f, { c: 'c8', ph: 'Les nombres en jeux' })}
      ${champ('N° de séance', 'numero', f, { c: 'c2', ph: '1' })}
      ${champ('Nombre total', 'total', f, { c: 'c2', ph: '19', aide: '« Séance : 1/19 »' })}
      ${champ('Date', 'date', f, { c: 'c3', type: 'date', aide: 'reprise dans le titre (jj/mm)' })}
      ${champ('Titre de la séance (ligne 2)', 'titre', f, { c: 'c5', ph: 'Dénombrer, construire la dizaine' })}
      <label class="check c12"><input type="checkbox" data-f="dateDansCase" ${f.dateDansCase ? 'checked' : ''}> Écrire aussi la date dans la case « Date : » (sinon la case reste à compléter à la main)</label>
    </div></div>
    <div class="carte"><h3>Ligne d’informations</h3><div class="grille">
      ${champ('Domaine', 'domaine', f, { c: 'c4', ph: 'mathématiques – nombres' })}
      ${champ('Séquence', 'sequence', f, { c: 'c5', ph: 'Construire le nombre en ateliers' })}
      ${champ('Durée', 'duree', f, { c: 'c3', ph: '45 min' })}
    </div></div>
    <div class="carte"><h3>Co-enseignement <span class="pastille np">non imprimé</span></h3><div class="grille">
      ${champ('Intervenants', 'intervenants', f, { c: 'c6', area: true, rows: 3, aide: 'un par ligne, tel qu’écrit dans la fiche (« la maîtresse », « le maître E »…)' })}
      ${champ('Modalité de co-enseignement', 'modalite', f, { c: 'c6', select: MODALITES, aide: 'oriente les propositions d’Albert' })}
    </div></div>`;
  }

  function secReferents(f) {
    const tous = new Set(REFS_DEFAUT);
    db.fiches.forEach(x => x.referents.forEach(r => r.trim() && tous.add(r.trim())));
    const dispo = Array.from(tous).filter(r => !f.referents.some(x => x.trim() === r));
    return `<div class="carte"><h3>Référents (5 par ligne à l’impression)
        <span class="actions">${dispo.length ? `<select id="ref-biblio" class="btn petit" style="max-width:320px"><option value="">Reprendre un référent déjà utilisé…</option>${dispo.map((r, i) => `<option value="${i}">${esc(r.replace(/\n/g, ' · '))}</option>`).join('')}</select>` : ''}
        <button class="btn petit" data-act="ref-ajout">＋ Référent</button></span></h3>
      <div class="ref-liste">${f.referents.map((r, i) => `<div class="ref-item"><textarea class="zone" data-ref="${i}" rows="5" placeholder="Titre&#10;Auteur – éditeur">${esc(r)}</textarea><button class="btn discret petit x" data-act="ref-suppr" data-i="${i}" title="Retirer">✕</button></div>`).join('') || '<p class="astuce">Aucun référent. Chaque retour à la ligne est conservé tel quel (texte centré).</p>'}</div>
      <script type="application/json" id="ref-dispo">${JSON.stringify(dispo).replace(/</g, '\\u003c')}</script>
    </div>`;
  }

  function listeChamp(label, key, f, aide, ia = true) {
    return `<div class="carte"><h3>${label}<span class="actions">${ia ? btnIA('liste:' + key + ':proposer', 'Proposer') + btnIA('liste:' + key + ':ameliorer', 'Améliorer') : ''}</span></h3>
      <textarea class="zone" data-f="${key}" rows="${Math.max(3, lines(f[key]).length + 1)}">${esc(f[key])}</textarea>
      <p class="astuce">${aide}</p></div>`;
  }

  function secObjectifs(f) {
    return listeChamp('Compétences du cycle travaillées', 'competencesCycle', f, 'Une compétence par ligne, formulée comme dans le programme (vérifiez toujours la formulation proposée par Albert).')
      + `<div class="carte"><h3>Objectif d’apprentissage « cœur de cible »<span class="actions">${btnIA('coeur:proposer', 'Proposer')}${btnIA('coeur:ameliorer', 'Améliorer')}</span></h3>
          <textarea class="zone" data-f="coeurCible" rows="2">${esc(f.coeurCible)}</textarea>
          <label class="check" style="margin-top:8px"><input type="checkbox" data-f="afficherCible" ${f.afficherCible ? 'checked' : ''}> Afficher le schéma « cœur de cible » (H. Benoit) dans la fiche</label></div>`
      + listeChamp('Compétences spécifiques', 'competencesSpecifiques', f, 'Liées à la discipline.')
      + listeChamp('Compétences périphériques', 'competencesPeripheriques', f, 'Non liées à la tâche (attention, règles, langage, autonomie…) : elles peuvent faire l’objet de compensations.')
      + listeChamp('Objectifs de la séance', 'objectifsSeance', f, 'Observables, à l’infinitif.')
      + listeChamp('Critères de réussite', 'criteresReussite', f, 'Imprimés sans tiret : « J’ai réussi si… ».');
  }

  function secGroupes(f) {
    return `<div class="carte"><h3>Objectifs spécifiques par groupe<span class="actions">${btnIA('groupes', 'Proposer une différenciation')}<button class="btn petit" data-act="groupe-ajout">＋ Groupe</button></span></h3>
      ${f.objectifsGroupes.map((g, i) => `<div class="grille" style="margin-bottom:8px;align-items:end">
          <label class="champ c2">Groupe<input type="text" data-g="${i}" data-gf="groupe" value="${esc(g.groupe)}"></label>
          <label class="champ c8">Objectif<input type="text" data-g="${i}" data-gf="texte" value="${esc(g.texte)}"></label>
          <div class="c2"><button class="btn petit" data-act="groupe-haut" data-i="${i}" title="Monter">↑</button> <button class="btn danger petit" data-act="groupe-suppr" data-i="${i}" title="Retirer">✕</button></div>
        </div>`).join('')}
      <p class="astuce">Imprimé sous la forme « Gr. 1 : … ».</p></div>`;
  }

  const ICONES_BLOC = { action: 'assets/enseignant.png', question: 'assets/question.png', texte: '' };
  function secDeroule(f) {
    const n = f.phases.length;
    return `<div class="carte" style="background:#fafafa"><h3>Outils rapides<span class="actions">
        <button class="btn petit" data-act="biblio">📚 Bibliothèque (${db.biblio.length})</button>
        <button class="btn petit" data-act="rotations">🔁 Générer les rotations d’ateliers</button>
        <button class="btn petit" data-act="phases-ouvrir">Tout déplier</button><button class="btn petit" data-act="phases-fermer">Tout replier</button></span></h3>
        <p class="astuce" style="margin:0">☆ sur une phase l’enregistre dans la bibliothèque pour la réutiliser dans n’importe quelle fiche. Le générateur crée les lignes « Rotation 1 : Gr. 1 → … » et, si vous le souhaitez, une phase par atelier.</p></div>
      ${f.phases.map((p, i) => `
      <section class="phase ${p.ouvert ? '' : 'ferme'}" data-pid="${esc(p.id)}">
        <div class="phase-tete">
          <button class="btn discret petit" data-act="phase-toggle" data-i="${i}" title="Replier / déplier">${p.ouvert ? '▾' : '▸'}</button>
          <input type="text" data-p="${i}" data-pf="titre" value="${esc(p.titre)}" list="dl-titres" placeholder="Titre de la phase (bandeau)">
          ${btnIA('phase:' + i, 'Compléter')}
          <button class="btn petit" data-act="phase-haut" data-i="${i}" ${i === 0 ? 'disabled' : ''} title="Monter">↑</button>
          <button class="btn petit" data-act="phase-bas" data-i="${i}" ${i === n - 1 ? 'disabled' : ''} title="Descendre">↓</button>
          <button class="btn petit" data-act="biblio-enreg" data-i="${i}" title="Enregistrer dans la bibliothèque">☆</button>
          <button class="btn petit" data-act="phase-dup" data-i="${i}" title="Dupliquer">⧉</button>
          <button class="btn danger petit" data-act="phase-suppr" data-i="${i}" title="Supprimer">✕</button>
        </div>
        <div class="phase-corps">
          <label class="champ c3"><span class="ico-lbl"><img src="assets/organisation.png" alt="">Organisation</span><input type="text" data-p="${i}" data-pf="organisation" value="${esc(p.organisation)}" list="dl-orgas"></label>
          <label class="champ c3"><span class="ico-lbl"><img src="assets/chrono.png" alt="">Durée</span><input type="text" data-p="${i}" data-pf="duree" value="${esc(p.duree)}" list="dl-durees"></label>
          <div class="c6"></div>
          <div class="c6"><div class="champ" style="font-weight:600;font-size:14px;margin-bottom:6px">Tâches de l’enseignant – questions métacognitives</div>
            <div class="blocs">${p.enseignant.map((b, j) => `
              <div class="bloc">
                <div class="type">${ICONES_BLOC[b.type] ? `<img src="${ICONES_BLOC[b.type]}" alt="">` : '<span style="width:28px;height:28px;display:inline-block"></span>'}
                  <select data-p="${i}" data-b="${j}" data-bf="type" title="Type de paragraphe">
                    <option value="action" ${b.type === 'action' ? 'selected' : ''}>Action</option>
                    <option value="question" ${b.type === 'question' ? 'selected' : ''}>Question</option>
                    <option value="texte" ${b.type === 'texte' ? 'selected' : ''}>Texte</option>
                  </select></div>
                <textarea class="zone" data-p="${i}" data-b="${j}" data-bf="texte" rows="${Math.max(2, b.texte.split('\n').length + 1)}">${esc(b.texte)}</textarea>
                <div class="mini"><button class="btn discret petit" data-act="bloc-haut" data-i="${i}" data-j="${j}" ${j === 0 ? 'disabled' : ''} title="Monter">↑</button><button class="btn discret petit" data-act="bloc-suppr" data-i="${i}" data-j="${j}" title="Supprimer">✕</button></div>
              </div>`).join('')}</div>
            <div class="ajouts">
              <button class="btn petit" data-act="bloc-ajout" data-i="${i}" data-type="action"><img src="assets/enseignant.png" alt="" style="width:18px"> Action</button>
              <button class="btn petit" data-act="bloc-ajout" data-i="${i}" data-type="question"><img src="assets/question.png" alt="" style="width:18px"> Question métacognitive</button>
              <button class="btn petit" data-act="bloc-ajout" data-i="${i}" data-type="observation">Observation diagnostique</button>
              <button class="btn petit" data-act="bloc-ajout" data-i="${i}" data-type="texte">Texte</button>
            </div></div>
          <label class="champ c6"><span class="ico-lbl"><img src="assets/eleve-fille.png" alt=""><img src="assets/eleve-garcon.png" alt="">Tâche de l’élève – attendus</span><textarea data-p="${i}" data-pf="eleve" rows="5">${esc(p.eleve)}</textarea></label>
          <label class="champ c6"><span class="ico-lbl"><img src="assets/materiel.png" alt="">Matériel <small>une ligne = un tiret</small></span><textarea data-p="${i}" data-pf="materiel" rows="4">${esc(p.materiel)}</textarea></label>
          <label class="champ c6"><span class="ico-lbl"><img src="assets/compensation.png" alt="">Compensation – étayage <small>une ligne = « -… »</small></span><textarea data-p="${i}" data-pf="compensation" rows="4">${esc(p.compensation)}</textarea></label>
        </div>
      </section>`).join('')}
      <div class="ajouts"><button class="btn plein" data-act="phase-ajout">＋ Ajouter une phase</button><button class="btn" data-act="biblio">📚 Insérer depuis la bibliothèque</button></div>`;
  }

  function secObservation(f) {
    return `<div class="carte" style="background:#fafafa"><h3>Après la séance<span class="actions"><button class="btn ia petit" data-act="seance-suivante-ia">✨ Préparer la séance ${esc(String((parseInt(f.numero, 10) || 0) + 1))} à partir de ces observations</button></span></h3>
      <p class="astuce" style="margin:0">Dictez vos constats (🎤) dans Observation ou Notes : Albert s’en sert pour faire progresser la séance suivante.</p></div>
      <div class="grille">
      ${champ('Observation', 'observation', f, { c: 'c6', area: true, rows: 6, aide: 'laissez vide pour compléter à la main après la séance' })}
      ${champ('Notes', 'notes', f, { c: 'c6', area: true, rows: 6 })}
      ${champ('Notes rapides (brouillon)', 'notesRapides', f, { c: 'c12', area: true, rows: 5, np: true, aide: 'vos notes en vrac : « ✨ Depuis mes notes » peut s’en servir pour préremplir la fiche' })}
    </div>`;
  }

  /* La page 1 du modèle tient sur une feuille A4 paysage (18,46 cm utiles) :
     si le contenu déborde, on la réduit légèrement plutôt que de la couper. */
  const HAUTEUR_UTILE_CM = 18.3;
  function zoomPage1(f) {
    const m = document.createElement('div');
    m.style.cssText = 'position:absolute;left:-20000px;top:0;visibility:hidden';
    m.innerHTML = renderFiche(f, { phasesEntieres: db.settings.phasesEntieres });
    document.body.appendChild(m);
    const h = m.querySelector('.page1').offsetHeight / 37.795;
    m.remove();
    return h > HAUTEUR_UTILE_CM ? Math.max(0.7, HAUTEUR_UTILE_CM / h) : 1;
  }
  function appliquerPage1(conteneur, f) {
    const p1 = conteneur.querySelector('.page1'); if (!p1) return 1;
    const z = zoomPage1(f);
    if (z < 1) { p1.style.zoom = z.toFixed(4); p1.style.width = (27.16 / z).toFixed(3) + 'cm'; }
    return z;
  }

  function renderApercu(f) {
    main.innerHTML = `<p class="apercu-note">Aperçu fidèle à l’export. La coupure entre pages est indicative : celle du PDF fait foi (le déroulement commence toujours en page 2).</p>
      <div class="apercu-zone"><div class="feuille" id="feuille">${renderFiche(f, { phasesEntieres: db.settings.phasesEntieres })}</div></div>`;
    const z = appliquerPage1($('#feuille'), f);
    if (z < 1) $('.apercu-note', main).insertAdjacentHTML('beforeend', ` <b>Page 1 réduite à ${Math.round(z * 100)} % pour tenir sur une feuille.</b>`);
    ajusterZoom();
  }
  function ajusterZoom() {
    const fe = $('#feuille'); if (!fe) return;
    const dispo = main.clientWidth - 70;
    const largeur = 29.7 * 37.795;
    fe.style.zoom = Math.min(1, dispo / largeur).toFixed(3);
  }
  window.addEventListener('resize', ajusterZoom);

  /* ------------------------------------------------------------------ *
   *  Saisie
   * ------------------------------------------------------------------ */
  function onInput(e) {
    if (vue === 'sequence') { onSeqInput(e); return; }
    const t = e.target, f = cur(); if (!f) return;
    const val = t.type === 'checkbox' ? t.checked : t.value;
    if (t.dataset.f) {
      f[t.dataset.f] = val;
      if (['theme', 'numero', 'titre', 'date'].includes(t.dataset.f)) { renderChoix(); const s = $('.sous', main); if (s) s.textContent = titreSeance(f) + (f.theme ? ' · ' + f.theme : ''); }
    } else if (t.dataset.ref !== undefined) {
      f.referents[+t.dataset.ref] = val;
    } else if (t.dataset.g !== undefined) {
      f.objectifsGroupes[+t.dataset.g][t.dataset.gf] = val;
    } else if (t.dataset.p !== undefined) {
      const p = f.phases[+t.dataset.p];
      if (t.dataset.b !== undefined) {
        p.enseignant[+t.dataset.b][t.dataset.bf] = val;
        if (t.dataset.bf === 'type') { touch(); renderMain(); return; }
      } else p[t.dataset.pf] = val;
    } else return;
    touch();
    if (e.type === 'change') renderNav();
  }
  main.addEventListener('input', onInput);
  main.addEventListener('input', e => { if (e.target.tagName === 'TEXTAREA') autoHauteur(e.target); });
  main.addEventListener('change', e => {
    if (e.target.classList.contains('nav-mobile')) { section = e.target.value; renderMain(); return; }
    if (e.target.id === 'seq-choix') { db.currentSeqId = e.target.value; save(); renderMain(); return; }
    if (vue === 'sequence') { onSeqInput(e); return; }
    if (e.target.id === 'ref-biblio') {
      const dispo = JSON.parse($('#ref-dispo').textContent); const r = dispo[+e.target.value];
      if (r) { cur().referents.push(r); touch(); renderMain(); }
      return;
    }
    if (e.target.type === 'checkbox' || e.target.tagName === 'SELECT') onInput(e); else renderNav();
  });

  /* ------------------------------------------------------------------ *
   *  Actions
   * ------------------------------------------------------------------ */
  function ouvrir(f) { db.fiches.push(f); db.currentId = f.id; section = 'entete'; vue = 'saisie'; save(); renderMain(); }

  /* Rotations : lit les lignes « Rotation k : Gr. 1 → X, Gr. 2 → Y… » et calcule
     celles de la séance suivante, pour que chaque groupe commence par l'atelier
     qu'il n'a pas encore fait. Renvoie null si les lignes ne suivent pas le cycle. */
  const RE_ROT = /^Rotation\s+(\d+)\s*:\s*(.+?)\.?\s*$/;
  function lireRotations(f) {
    const L = [];
    f.phases.forEach(p => p.enseignant.forEach(b => b.texte.split('\n').forEach(ln => {
      const m = RE_ROT.exec(ln.trim()); if (!m) return;
      L.push(m[2].split(/\s*,\s*/).map(x => { const q = /^(.+?)\s*→\s*(.+)$/.exec(x); return q ? { g: q[1].trim(), a: q[2].trim() } : null; }));
    })));
    return L;
  }
  function rotationsSuivantes(f) {
    const L = lireRotations(f);
    if (!L.length || L.some(r => r.some(x => !x))) return null;
    const n = L[0].length, groupes = L[0].map(x => x.g), ateliers = L[0].map(x => x.a);
    const cyclique = L.every((r, j) => r.length === n && r.every((x, g) => x.g === groupes[g] && x.a === ateliers[(g + j) % n]));
    if (!cyclique) return null;
    const dep = L.length;
    return L.map((r, j) => `Rotation ${j + 1} : ${groupes.map((g, gi) => `${g} → ${ateliers[(gi + dep + j) % n]}`).join(', ')}.`);
  }
  function remplacerRotations(f, nouvelles) {
    let k = 0, dernier = null;
    f.phases.forEach(p => p.enseignant.forEach(b => {
      const out = [];
      b.texte.split('\n').forEach(ln => {
        if (!RE_ROT.test(ln.trim())) return out.push(ln);
        if (k < nouvelles.length) { out.push(nouvelles[k++]); dernier = b; }
      });
      b.texte = out.join('\n');
    }));
    if (dernier && k < nouvelles.length) dernier.texte += '\n' + nouvelles.slice(k).join('\n');
    else if (!k && nouvelles.length && f.phases[0]) f.phases[0].enseignant.push({ type: 'texte', texte: nouvelles.join('\n') });
  }
  function baseSuivante(f) {
    const n = clone(f); n.id = uid(); n.createdAt = n.updatedAt = Date.now(); delete n.exemple;
    const num = parseInt(f.numero, 10);
    n.numero = isNaN(num) ? f.numero : String(num + 1);
    n.date = ''; n.observation = ''; n.notes = ''; n.notesRapides = '';
    n.phases.forEach(p => { p.id = uid(); });
    const rot = rotationsSuivantes(f);
    if (rot) remplacerRotations(n, rot);
    return { n: normalize(n), rot };
  }
  function seanceSuivante() {
    const f = cur(); if (!f) return;
    const q = seqDe(f), k = parseInt(f.numero, 10);
    if (q && !isNaN(k) && q.plan[k] && !ficheDeLigne(q.plan[k])) { ouvrirDepuisPlan(q, k, squeletteFiche(q, k)); toast(`Séance ${k + 1} créée depuis le plan de séquence.`); return; }
    const { n, rot } = baseSuivante(f);
    ouvrir(n);
    toast(`Séance ${n.numero} créée${rot ? ', rotations poursuivies' : ''} : pensez au titre, à la date et aux objectifs.`);
  }

  function telecharger(nom, obj) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  const slug = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
  const aujourdHui = () => new Date().toISOString().slice(0, 10);
  const nomFichier = f => `Seance_${slug(f.theme) || 'fiche'}_${f.numero || ''}_${slug(f.titre)}`.replace(/_+$/, '');

  function importer(file) {
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = JSON.parse(r.result);
        const liste = Array.isArray(data) ? data : (data.fiches ? data.fiches : (data.phases ? [data] : null));
        if (!liste) throw new Error('fichier non reconnu');
        let nb = 0;
        (Array.isArray(data.sequences) ? data.sequences : []).forEach(x => {
          const q = normSeq(x); const i = db.sequences.findIndex(y => y.id === q.id);
          if (i >= 0) db.sequences[i] = q; else db.sequences.push(q);
        });
        (Array.isArray(data.biblio) ? data.biblio : []).forEach(it => {
          if (!it || !it.phase) return;
          const i = db.biblio.findIndex(y => y.id === it.id || y.nom.toLowerCase() === String(it.nom || '').toLowerCase());
          if (i >= 0) db.biblio[i] = it; else db.biblio.push(it);
          nb++;
        });
        let ajout = 0, maj = 0;
        liste.forEach(x => {
          const f = normalize(x); const i = db.fiches.findIndex(y => y.id === f.id);
          if (i >= 0) { db.fiches[i] = f; maj++; } else { db.fiches.push(f); ajout++; }
          db.currentId = f.id;
        });
        save(true); renderMain(); toast(`${ajout} fiche(s) ajoutée(s), ${maj} mise(s) à jour${nb ? `, ${nb} élément(s) de bibliothèque` : ''}.`);
      } catch (e) { alert('Import impossible : ' + e.message); }
    };
    r.readAsText(file);
  }

  function exporterPDF() {
    const f = cur(); if (!f) return;
    const root = $('#print-root');
    root.innerHTML = renderFiche(f, { phasesEntieres: db.settings.phasesEntieres });
    appliquerPage1(root, f);
    const titre = document.title;
    document.title = nomFichier(f);
    const imgs = $$('img', root);
    Promise.all(imgs.map(im => im.complete ? 0 : new Promise(res => { im.onload = im.onerror = res; })))
      .then(() => (document.fonts ? document.fonts.ready : 0))
      .then(() => {
        const fin = () => { document.title = titre; window.removeEventListener('afterprint', fin); };
        window.addEventListener('afterprint', fin);
        if (!db.astucePdf) { db.astucePdf = true; save(true); alert('Dans la fenêtre d’impression :\n• Destination : « Enregistrer au format PDF »\n• Plus de paramètres : décochez « En-têtes et pieds de page », gardez « Graphiques d’arrière-plan » coché.\n\n(Ce message ne s’affiche qu’une fois.)'); }
        window.print();
        setTimeout(fin, 1500);
      });
  }

  const ACTIONS = {
    'nouvelle-vierge': () => ouvrir(ficheVierge()),
    'nouvelle-ateliers': () => {
      const f = ficheVierge(); f.groupe = '(3 groupes)'; f.modalite = 'ateliers';
      f.phases = [phase('Enrôlement – mise en situation', 'classe entière', '5 min'), phase('Consolidation – transfert', 'classe entière', '5 min')];
      ouvrir(f); section = 'deroule'; renderMain(); modaleRotations();
    },
    'seance-suivante': seanceSuivante,
    'seance-suivante-ia': () => modaleSuivanteIA(),
    'biblio': () => modaleBiblio(),
    'biblio-enreg': d => enregistrerBiblio(+d.i),
    'dupliquer': () => {
      const f = cur(); if (!f) return;
      const n = clone(f); n.id = uid(); n.createdAt = n.updatedAt = Date.now(); delete n.exemple;
      n.titre = (n.titre || '') + ' (copie)'; n.phases.forEach(p => { p.id = uid(); });
      ouvrir(normalize(n));
    },
    'depuis-notes': () => modaleNotes(),
    'vue-saisie': () => { vue = 'saisie'; renderMain(); },
    'vue-apercu': () => { vue = 'apercu'; renderMain(); },
    'pdf': exporterPDF,
    'export-fiche': () => { const f = cur(); if (f) telecharger(nomFichier(f) + '.json', f); },
    'export-tout': () => telecharger(`fiches-co-enseignement_${aujourdHui()}.json`, { app: 'fiches-co-enseignement', version: 1, date: new Date().toISOString(), fiches: db.fiches, biblio: db.biblio, sequences: db.sequences }),
    'importer': () => $('#fichier-import').click(),
    'parametres': modaleParametres,
    'supprimer': () => {
      const f = cur(); if (!f) return;
      if (!confirm(`Supprimer définitivement « ${libelleFiche(f)} » ?\nPensez à sauvegarder vos fiches (.json) régulièrement.`)) return;
      db.fiches = db.fiches.filter(x => x.id !== f.id); db.currentId = db.fiches[0] ? db.fiches[0].id : null;
      save(true); renderMain();
    },
    'ref-ajout': () => { cur().referents.push(''); touch(); renderMain(); const t = $$('[data-ref]').pop(); if (t) t.focus(); },
    'ref-suppr': d => { cur().referents.splice(+d.i, 1); touch(); renderMain(); },
    'groupe-ajout': () => { const g = cur().objectifsGroupes; g.push({ groupe: `Gr. ${g.length + 1}`, texte: '' }); touch(); renderMain(); },
    'groupe-suppr': d => { cur().objectifsGroupes.splice(+d.i, 1); touch(); renderMain(); },
    'groupe-haut': d => { const a = cur().objectifsGroupes, i = +d.i; if (i > 0) { [a[i - 1], a[i]] = [a[i], a[i - 1]]; touch(); renderMain(); } },
    'phase-ajout': () => { cur().phases.push(phase()); touch(); renderMain(); const t = $$('[data-pf="titre"]').pop(); if (t) { t.focus(); t.scrollIntoView({ block: 'center' }); } },
    'phase-suppr': d => { const p = cur().phases[+d.i]; if (confirm(`Supprimer la phase « ${p.titre || 'sans titre'} » ?`)) { cur().phases.splice(+d.i, 1); touch(); renderMain(); } },
    'phase-dup': d => { const a = cur().phases, p = clone(a[+d.i]); p.id = uid(); a.splice(+d.i + 1, 0, p); touch(); renderMain(); },
    'phase-haut': d => { const a = cur().phases, i = +d.i; if (i > 0) { [a[i - 1], a[i]] = [a[i], a[i - 1]]; touch(); renderMain(); } },
    'phase-bas': d => { const a = cur().phases, i = +d.i; if (i < a.length - 1) { [a[i + 1], a[i]] = [a[i], a[i + 1]]; touch(); renderMain(); } },
    'phase-toggle': d => { const p = cur().phases[+d.i]; p.ouvert = !p.ouvert; save(); renderMain(); },
    'phases-ouvrir': () => { cur().phases.forEach(p => p.ouvert = true); save(); renderMain(); },
    'phases-fermer': () => { cur().phases.forEach(p => p.ouvert = false); save(); renderMain(); },
    'bloc-ajout': d => {
      const p = cur().phases[+d.i];
      const b = d.type === 'observation' ? { type: 'texte', texte: '**Observation diagnostique :** ' } : { type: d.type, texte: d.type === 'question' ? '« ' : '' };
      p.enseignant.push(b); touch(); renderMain();
      const ta = $(`textarea[data-p="${d.i}"][data-b="${p.enseignant.length - 1}"]`);
      if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
    },
    'bloc-suppr': d => { cur().phases[+d.i].enseignant.splice(+d.j, 1); touch(); renderMain(); },
    'bloc-haut': d => { const a = cur().phases[+d.i].enseignant, j = +d.j; if (j > 0) { [a[j - 1], a[j]] = [a[j], a[j - 1]]; touch(); renderMain(); } },
    'rotations': () => modaleRotations(),
  };

  // La barre peut passer sur plusieurs lignes : garder les menus dans la fenêtre,
  // quelle que soit la position de leur bouton après ce retour à la ligne.
  function placerMenu(menu) {
    const pop = $('.menu-pop', menu);
    if (!pop) return;
    pop.style.transform = '';
    pop.style.maxHeight = '';
    const marge = 8;
    const haut = pop.getBoundingClientRect().top;
    pop.style.maxHeight = Math.max(0, window.innerHeight - haut - marge) + 'px';
    // Mesurer après l'ajout éventuel de la barre de défilement verticale.
    const rect = pop.getBoundingClientRect();
    const largeur = document.documentElement.clientWidth;
    const decalage = Math.max(marge - rect.left, Math.min(0, largeur - marge - rect.right));
    pop.style.transform = `translateX(${decalage}px)`;
  }
  function replacerMenus() { $$('.menu.open').forEach(placerMenu); }
  window.addEventListener('resize', replacerMenus);
  window.addEventListener('scroll', replacerMenus, { passive: true });

  document.addEventListener('click', e => {
    const m = e.target.closest('[data-menu]');
    $$('.menu.open').forEach(x => { if (!m || x.id !== m.dataset.menu) x.classList.remove('open'); });
    if (m) {
      const menu = $('#' + m.dataset.menu);
      if (menu.classList.toggle('open')) placerMenu(menu);
      return;
    }
    const sec = e.target.closest('[data-section]');
    if (sec) { section = sec.dataset.section; vue = 'saisie'; renderMain(); main.scrollIntoView({ block: 'start' }); return; }
    const ai = e.target.closest('[data-ai]');
    if (ai) { lancerIA(ai.dataset.ai); return; }
    const b = e.target.closest('[data-act]');
    if (b && !b.disabled && ACTIONS[b.dataset.act]) { e.preventDefault(); ACTIONS[b.dataset.act](b.dataset); }
  });
  $('#choix-fiche').addEventListener('change', e => { db.currentId = e.target.value; save(); renderMain(); });
  $('#fichier-import').addEventListener('change', e => { if (e.target.files[0]) importer(e.target.files[0]); e.target.value = ''; });
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') { e.preventDefault(); exporterPDF(); }
    if (e.key === 'Escape') fermerModale();
  });

  /* ------------------------------------------------------------------ *
   *  Modale
   * ------------------------------------------------------------------ */
  function modale({ titre, corps, boutons = [], large = false }) {
    const m = $('#modale');
    m.className = 'modale' + (large ? ' large' : '');
    m.innerHTML = `<header><h2>${titre}</h2><span class="spacer"></span><button class="btn discret" data-close>✕</button></header>
      <div class="corps">${corps}</div>
      <footer>${boutons.map((b, i) => `<button class="btn ${b.cls || ''}" data-mb="${i}">${b.label}</button>`).join('')}</footer>`;
    $('#voile').classList.add('on');
    m.onclick = e => {
      if (e.target.closest('[data-close]')) return fermerModale();
      const b = e.target.closest('[data-mb]'); if (b && !b.disabled) boutons[+b.dataset.mb].onClick(m);
    };
    return m;
  }
  function fermerModale() { $('#voile').classList.remove('on'); $('#modale').innerHTML = ''; }
  $('#voile').addEventListener('mousedown', e => { if (e.target.id === 'voile') fermerModale(); });

  /* ------------------------------------------------------------------ *
   *  Générateur de rotations
   * ------------------------------------------------------------------ */
  const court = s => (s || '').trim().replace(/^(le|la|les)\s+/i, '').replace(/^l['’]\s*/i, '');
  function lignesRotation(r) {
    const n = r.ateliers.length, out = [];
    for (let k = 0; k < r.nbRot; k++) {
      const parts = [];
      for (let g = 0; g < r.nbGroupes; g++) {
        const a = r.ateliers[(g + k) % n];
        parts.push(`${r.prefixe} ${g + 1} → ${a.anime && a.anime.trim() && a.anime.trim() !== 'autonomie' ? court(a.anime) : 'autonomie'}`);
      }
      out.push(`Rotation ${k + 1} : ${parts.join(', ')}.`);
    }
    return out;
  }
  function modaleRotations() {
    const f = cur(); if (!f) return;
    const mg = /(\d+)\s*groupes?/i.exec(f.groupe), mt = /de\s*(\d+)/i.exec(f.groupe);
    const inter = lines(f.intervenants);
    const r = {
      nbGroupes: mg ? +mg[1] : 3, taille: mt ? mt[1] : '', prefixe: 'Gr.', nbRot: 2, duree: 15,
      ateliers: [], phases: true, lignes: true,
    };
    for (let i = 0; i < r.nbGroupes; i++) r.ateliers.push({ nom: '', anime: inter[i] || (i === r.nbGroupes - 1 ? 'autonomie' : '') });
    const corps = () => `
      <div class="grille">
        <label class="champ c3">Nombre de groupes<input type="number" min="1" max="8" id="r-ng" value="${r.nbGroupes}"></label>
        <label class="champ c3">Élèves par groupe<input type="text" id="r-t" value="${esc(r.taille)}" placeholder="5"></label>
        <label class="champ c3">Nombre de rotations<input type="number" min="1" max="8" id="r-nr" value="${r.nbRot}"></label>
        <label class="champ c3">Minutes par rotation<input type="number" min="1" max="90" id="r-d" value="${r.duree}"></label>
      </div>
      <table class="rot-table"><tr><th style="width:30px">#</th><th>Nom de l’atelier (entre « »)</th><th style="width:34%">Animé par</th></tr>
        ${r.ateliers.map((a, i) => `<tr><td>${i + 1}</td><td><input data-ra="${i}" data-rk="nom" value="${esc(a.nom)}" placeholder="La marchande"></td>
          <td><input data-ra="${i}" data-rk="anime" value="${esc(a.anime)}" list="dl-inter" placeholder="la maîtresse / autonomie"></td></tr>`).join('')}
      </table>
      <p class="astuce">Le groupe g passe à l’atelier (g + rotation) : avec 3 groupes et 3 ateliers, chaque groupe change d’atelier à chaque rotation.</p>
      <label class="check"><input type="checkbox" id="r-l" ${r.lignes ? 'checked' : ''}> Écrire les lignes de rotation dans la 1re phase (« ${esc(f.phases[0] ? f.phases[0].titre || 'phase 1' : 'nouvelle phase')} »)</label>
      <label class="check"><input type="checkbox" id="r-p" ${r.phases ? 'checked' : ''}> Créer une phase par atelier (titre, organisation, durée)</label>
      <h4 style="margin:14px 0 6px">Aperçu</h4>
      <div id="r-apercu" class="mini-apercu" style="background:#f6f6f6;font-size:14px"></div>`;
    const apercu = () => {
      const l = lignesRotation(r);
      const ph = r.ateliers.map(a => titreAtelier(a));
      $('#r-apercu').innerHTML = `<div>${l.map(esc).join('<br>')}</div>${r.phases ? `<div style="margin-top:8px;color:#666">Phases : ${ph.map(esc).join(' · ')}</div>` : ''}`;
    };
    const titreAtelier = a => {
      const nom = a.nom.trim() ? ` – « ${a.nom.trim()} »` : '';
      return a.anime && a.anime.trim() && a.anime.trim() !== 'autonomie' ? `Atelier avec ${a.anime.trim()}${nom}` : `Atelier en autonomie${nom}`;
    };
    const m = modale({
      titre: '🔁 Rotations d’ateliers', corps: corps(), large: false,
      boutons: [{ label: 'Annuler', cls: 'discret', onClick: fermerModale }, {
        label: 'Insérer dans la fiche', cls: 'plein', onClick: () => {
          const l = lignesRotation(r);
          if (r.lignes) {
            if (!f.phases.length) f.phases.push(phase('Enrôlement – mise en situation', 'classe entière', '5 min'));
            const p0 = f.phases[0];
            p0.enseignant = p0.enseignant.filter(b => !/^Rotation 1\s*:/.test(b.texte.trim()));
            const vide = p0.enseignant.find(b => !b.texte.trim());
            if (vide && p0.enseignant.length === 1) { vide.type = 'action'; vide.texte = 'Présenter les ateliers du jour et montrer le tableau des rotations.\n' + l.join('\n'); }
            else p0.enseignant.push({ type: 'texte', texte: l.join('\n') });
          }
          if (r.phases) {
            const nouvelles = r.ateliers.map(a => phase(titreAtelier(a), r.taille ? `groupe de ${r.taille}` : 'groupe', r.nbRot > 1 ? `${r.nbRot} × ${r.duree} min` : `${r.duree} min`));
            f.phases.splice(f.phases.length ? 1 : 0, 0, ...nouvelles);
          }
          if (r.taille && !/de\s*\d+/.test(f.groupe)) f.groupe = (f.groupe.replace(/\(.*\)/, '').trim() + ` (${r.nbGroupes} groupes de ${r.taille})`).trim();
          touch(); fermerModale(); section = 'deroule'; vue = 'saisie'; renderMain(); toast('Rotations insérées.');
        },
      }],
    });
    const relier = () => {
      apercu();
      m.querySelector('.corps').oninput = e => {
        const t = e.target;
        if (t.dataset.ra !== undefined) { r.ateliers[+t.dataset.ra][t.dataset.rk] = t.value; return apercu(); }
        if (t.id === 'r-t') r.taille = t.value.trim();
        if (t.id === 'r-nr') r.nbRot = Math.max(1, +t.value || 1);
        if (t.id === 'r-d') r.duree = Math.max(1, +t.value || 1);
        if (t.id === 'r-l') r.lignes = t.checked;
        if (t.id === 'r-p') r.phases = t.checked;
        if (t.id === 'r-ng') {
          r.nbGroupes = Math.min(8, Math.max(1, +t.value || 1));
          while (r.ateliers.length < r.nbGroupes) r.ateliers.push({ nom: '', anime: '' });
          r.ateliers.length = r.nbGroupes;
          m.querySelector('.corps').innerHTML = corps(); relier(); return;
        }
        apercu();
      };
    };
    // la datalist des intervenants doit exister dans la page
    if (!$('#dl-inter')) main.insertAdjacentHTML('beforeend', datalists());
    relier();
  }

  /* ------------------------------------------------------------------ *
   *  Albert
   * ------------------------------------------------------------------ */
  const SYS = `Tu es conseiller pédagogique en éducation inclusive (école primaire française, dispositif ULIS, co-enseignement). Tu aides un enseignant coordonnateur à rédiger des fiches de préparation de séance en co-enseignement.
Références : programmes du cycle 2 (BO n°41 du 31 octobre 2024) ; enseignement explicite ; conception universelle des apprentissages (CUA) ; modèle « Accessibilité pédagogique » d’Hervé Benoit :
- objectif « cœur de cible » = les compétences spécifiques choisies par l’enseignant comme objectif d’apprentissage ;
- compétences spécifiques = liées à la discipline ;
- compétences périphériques = non liées à la tâche (attention, mémoire de travail, inhibition, règles, langage oral, motricité fine, autonomie, coopération) : elles peuvent faire l’objet de compensation pour permettre d’atteindre le cœur de cible.
Style attendu : français correct, phrases courtes et concrètes, verbes à l’infinitif pour les compétences, objectifs et tâches ; questions métacognitives entre guillemets « » adressées à l’élève (tutoiement) ; critères de réussite à la première personne « J’ai réussi si je… » ; compensations et étayages concrets et réalisables en classe (matériel, aide humaine, réduction de la tâche, tutorat, supports visuels).
N’invente pas de nom d’élève. Réponds UNIQUEMENT avec un objet JSON valide, sans texte autour ni balises de code.`;

  function masquer(txt) {
    const noms = lines(db.settings.masques).sort((a, b) => b.length - a.length);
    const table = [];
    noms.forEach((n, i) => {
      const jeton = 'Élève' + String.fromCharCode(65 + (i % 26)) + (i >= 26 ? Math.floor(i / 26) : '');
      table.push([jeton, n]);
      const re = new RegExp(`(?<![\\p{L}])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'giu');
      txt = txt.replace(re, jeton);
    });
    return { txt, table };
  }
  function demasquer(txt, table) {
    table.forEach(([j, n]) => { txt = txt.split(j).join(n); });
    return txt;
  }

  async function albert(userPrompt, { max_tokens = 1500, temperature = 0.3 } = {}) {
    const { txt, table } = masquer(userPrompt);
    const headers = { 'Content-Type': 'application/json' };
    if (db.settings.token) headers['X-App-Token'] = db.settings.token;
    let r;
    try {
      r = await fetch(db.settings.relay || '/api/albert', { method: 'POST', headers, body: JSON.stringify({ messages: [{ role: 'system', content: SYS }, { role: 'user', content: txt }], max_tokens, temperature }) });
    } catch (e) { throw new Error('relais Albert injoignable (appli ouverte hors Vercel ?)'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `erreur ${r.status}`);
    return demasquer(j.text || '', table);
  }
  function parseJSON(t) {
    t = (t || '').replace(/```(?:json)?/gi, '').trim();
    const a = t.indexOf('{'), b = t.lastIndexOf('}');
    if (a < 0 || b < a) throw new Error('réponse d’Albert illisible');
    try { return JSON.parse(t.slice(a, b + 1)); }
    catch (e) { return JSON.parse(t.slice(a, b + 1).replace(/,\s*([}\]])/g, '$1')); }
  }

  function contexte(f, { phases = true } = {}) {
    const L = [];
    const add = (k, v) => { if (v && String(v).trim()) L.push(`${k} : ${String(v).trim()}`); };
    add('Groupe / classe', f.groupe); add('Thème', f.theme); add('Séance', titreSeance(f)); add('Domaine', f.domaine);
    add('Séquence', f.sequence); add('Durée', f.duree);
    add('Intervenants', lines(f.intervenants).join(', '));
    const mod = MODALITES.find(m => m[0] === f.modalite); if (mod && mod[0]) add('Modalité de co-enseignement', mod[1]);
    add('Compétences du cycle', lines(f.competencesCycle).join(' ; '));
    add('Objectif cœur de cible', f.coeurCible);
    add('Compétences spécifiques', lines(f.competencesSpecifiques).join(' ; '));
    add('Compétences périphériques', lines(f.competencesPeripheriques).join(' ; '));
    add('Objectifs de la séance', lines(f.objectifsSeance).join(' ; '));
    add('Critères de réussite', lines(f.criteresReussite).join(' ; '));
    if (phases && f.phases.length) L.push('Phases : ' + f.phases.map(p => `${p.titre || 'sans titre'} (${[p.organisation, p.duree].filter(Boolean).join(', ')})`).join(' | '));
    return L.join('\n');
  }

  const LISTES = {
    competencesCycle: { nom: 'compétences du cycle travaillées', consigne: '2 à 4 compétences du programme de cycle 2 (BO n°41 du 31 octobre 2024), formulées comme dans le programme, en lien direct avec la séance' },
    competencesSpecifiques: { nom: 'compétences spécifiques', consigne: '2 ou 3 compétences disciplinaires précises, à l’infinitif' },
    competencesPeripheriques: { nom: 'compétences périphériques', consigne: '3 à 5 compétences non disciplinaires mobilisées par les activités (attention, règles, langage, autonomie, motricité…), à l’infinitif' },
    objectifsSeance: { nom: 'objectifs de la séance', consigne: '2 à 4 objectifs observables et concrets, liés aux activités prévues, à l’infinitif' },
    criteresReussite: { nom: 'critères de réussite', consigne: '2 ou 3 critères compréhensibles par l’élève, commençant par « J’ai réussi si je »' },
  };

  function attente(m, msg = 'Albert rédige une proposition…') {
    m.querySelector('.corps').insertAdjacentHTML('beforeend', `<div class="attente" id="attente"><span class="roue"></span>${msg}</div>`);
    $$('footer button', m).forEach(b => b.disabled = true);
  }
  function finAttente(m) { const a = $('#attente', m); if (a) a.remove(); $$('footer button', m).forEach(b => b.disabled = false); }
  function erreurIA(m, e) {
    finAttente(m);
    m.querySelector('.corps').insertAdjacentHTML('beforeend', `<p class="erreur">${esc(e.message)}<br><small>Vérifiez Paramètres › Tester la connexion.</small></p>`);
  }

  function lancerIA(code) {
    const [type, a, b] = code.split(':');
    if (type === 'seq-plan') return iaPlan(curSeq());
    if (type === 'seq-reajuster') return iaReajuster(curSeq());
    if (type === 'seq-fiche') return iaFichePlan(curSeq(), +a);
    const f = cur(); if (!f) return;
    if (type === 'liste') return iaListe(f, a, b);
    if (type === 'coeur') return iaCoeur(f, a);
    if (type === 'groupes') return iaGroupes(f);
    if (type === 'phase') return iaPhase(f, +a);
  }

  function iaListe(f, key, mode) {
    const L = LISTES[key];
    const existant = lines(f[key]);
    if (mode === 'ameliorer' && !existant.length) return toast('Rien à améliorer : la liste est vide.');
    const m = modale({ titre: `✨ ${mode === 'ameliorer' ? 'Améliorer' : 'Proposer'} : ${L.nom}`, corps: '', boutons: [{ label: 'Fermer', cls: 'discret', onClick: fermerModale }] });
    attente(m);
    const prompt = `Fiche de séance :\n${contexte(f)}\n\n` + (mode === 'ameliorer'
      ? `Améliore la formulation de cette liste de ${L.nom} (${L.consigne}), sans en changer le sens ni en ajouter :\n- ${existant.join('\n- ')}`
      : `Propose des ${L.nom} : ${L.consigne}.` + (existant.length ? `\nÉléments déjà présents (ne pas les répéter) :\n- ${existant.join('\n- ')}` : ''))
      + `\nFormat : {"items": ["…", "…"]}`;
    albert(prompt, { max_tokens: 700 }).then(t => {
      const items = (parseJSON(t).items || []).map(x => String(x).trim()).filter(Boolean);
      if (!items.length) throw new Error('aucune proposition reçue');
      finAttente(m);
      m.querySelector('.corps').innerHTML = `${key === 'competencesCycle' ? '<p class="astuce" style="margin-top:0">Vérifiez la formulation exacte dans le programme avant de garder ces lignes.</p>' : ''}
        <ul class="prop-liste">${items.map((x, i) => `<li><label><input type="checkbox" data-it="${i}" checked> <span>${esc(x)}</span></label></li>`).join('')}</ul>`;
      const choix = () => $$('[data-it]', m).filter(c => c.checked).map(c => items[+c.dataset.it]);
      const foot = m.querySelector('footer');
      foot.innerHTML = '';
      [['Annuler', 'discret', fermerModale],
       ['Ajouter à la liste', '', () => { f[key] = existant.concat(choix()).join('\n'); fin(); }],
       ['Remplacer la liste', 'plein', () => { f[key] = choix().join('\n'); fin(); }]].forEach(([l, c, fn]) => {
        const bt = document.createElement('button'); bt.className = 'btn ' + c; bt.textContent = l; bt.onclick = fn; foot.appendChild(bt);
      });
    }).catch(e => erreurIA(m, e));
    const fin = () => { touch(); fermerModale(); renderMain(); toast('Proposition insérée.'); };
  }

  function iaCoeur(f, mode) {
    if (mode === 'ameliorer' && !f.coeurCible.trim()) return toast('Rien à améliorer : le champ est vide.');
    const m = modale({ titre: '✨ Objectif « cœur de cible »', corps: '', boutons: [{ label: 'Fermer', cls: 'discret', onClick: fermerModale }] });
    attente(m);
    const prompt = `Fiche de séance :\n${contexte(f)}\n\n` + (mode === 'ameliorer'
      ? `Améliore la formulation de l’objectif d’apprentissage « cœur de cible » (une phrase, à l’infinitif) : « ${f.coeurCible.trim()} »`
      : 'Propose l’objectif d’apprentissage « cœur de cible » de cette séance : une seule phrase à l’infinitif, précise et évaluable.')
      + '\nFormat : {"texte": "…", "variantes": ["…", "…"]}';
    albert(prompt, { max_tokens: 400 }).then(t => {
      const j = parseJSON(t); const props = [j.texte].concat(j.variantes || []).map(x => String(x || '').trim()).filter(Boolean);
      if (!props.length) throw new Error('aucune proposition reçue');
      finAttente(m);
      m.querySelector('.corps').innerHTML = `<ul class="prop-liste">${props.map((x, i) => `<li><label><input type="radio" name="coeur" value="${i}" ${i === 0 ? 'checked' : ''}> <span>${esc(x)}</span></label></li>`).join('')}</ul>`;
      const foot = m.querySelector('footer'); foot.innerHTML = '';
      const bt = document.createElement('button'); bt.className = 'btn plein'; bt.textContent = 'Utiliser cette formulation';
      bt.onclick = () => { f.coeurCible = props[+$('input[name=coeur]:checked', m).value]; touch(); fermerModale(); renderMain(); };
      foot.appendChild(bt);
    }).catch(e => erreurIA(m, e));
  }

  function iaGroupes(f) {
    const mg = /(\d+)\s*groupes?/i.exec(f.groupe);
    const n = mg ? +mg[1] : Math.max(f.objectifsGroupes.length, 3);
    const m = modale({ titre: '✨ Objectifs spécifiques par groupe', corps: '', boutons: [{ label: 'Fermer', cls: 'discret', onClick: fermerModale }] });
    attente(m);
    const prompt = `Fiche de séance :\n${contexte(f)}\n\nPropose un objectif spécifique pour chacun des ${n} groupes de besoin (Gr. 1 = besoin d’étayage le plus fort, Gr. ${n} = élèves les plus avancés), même tâche de départ, différenciée par l’aide, le matériel ou la complexité. Une phrase courte à l’infinitif, en minuscule initiale.\nFormat : {"groupes": [{"groupe": "Gr. 1", "texte": "…"}]}`;
    albert(prompt, { max_tokens: 700 }).then(t => {
      const g = (parseJSON(t).groupes || []).map(x => ({ groupe: String(x.groupe || '').trim(), texte: String(x.texte || '').trim() })).filter(x => x.texte);
      if (!g.length) throw new Error('aucune proposition reçue');
      finAttente(m);
      m.querySelector('.corps').innerHTML = `<ul class="prop-liste">${g.map(x => `<li><label><span><b>${esc(x.groupe)}</b> : ${esc(x.texte)}</span></label></li>`).join('')}</ul>`;
      const foot = m.querySelector('footer'); foot.innerHTML = '';
      const bt = document.createElement('button'); bt.className = 'btn plein'; bt.textContent = 'Remplacer les objectifs par groupe';
      bt.onclick = () => { f.objectifsGroupes = g; touch(); fermerModale(); renderMain(); };
      foot.appendChild(bt);
    }).catch(e => erreurIA(m, e));
  }

  function phaseDepuisJSON(x, base) {
    const p = base ? clone(base) : phase();
    if (x.titre) p.titre = String(x.titre);
    if (x.organisation) p.organisation = String(x.organisation);
    if (x.duree) p.duree = String(x.duree);
    if (Array.isArray(x.enseignant)) p.enseignant = x.enseignant.map(b => ({ type: ['action', 'question', 'texte'].includes(b.type) ? b.type : 'texte', texte: String(b.texte || '').trim() })).filter(b => b.texte);
    PHASE_LIST_KEYS.forEach(k => { if (x[k] != null) p[k] = asText(x[k]); });
    return p;
  }
  function tablePhase(p) {
    return `<div class="mini-apercu"><div style="zoom:.62">${renderFiche({ phases: [p] }).replace(/[\s\S]*?(<table class="deroule[\s\S]*?<\/table>)[\s\S]*/, '<div class="fiche">$1</div>').replace(' saut-page', '')}</div></div>`;
  }

  function iaPhase(f, i) {
    const p = f.phases[i];
    const m = modale({
      titre: `✨ Compléter la phase « ${esc(p.titre || 'sans titre')} »`, large: true,
      corps: `<label class="champ">Ce que vous prévoyez (en vrac, facultatif)<textarea class="zone" id="ia-notes" rows="4" placeholder="ex. : jeu de la marchande, prix jusqu’à 20 €, payer avec billets de 10 et pièces de 1, la maîtresse fait la marchande puis un élève…"></textarea></label>
        <p class="astuce">Albert s’appuie aussi sur l’en-tête, les objectifs et le contenu actuel de la phase.</p><div id="ia-res"></div>`,
      boutons: [{ label: 'Fermer', cls: 'discret', onClick: fermerModale }, { label: '✨ Proposer', cls: 'ia', onClick: go }],
    });
    Dictee.equiper(m);
    function go() {
      $('#ia-res', m).innerHTML = '';
      attente(m);
      const actuel = [p.enseignant.map(b => `[${b.type}] ${b.texte}`).join('\n'), p.eleve && 'Élève : ' + p.eleve, p.materiel && 'Matériel : ' + p.materiel, p.compensation && 'Compensation : ' + p.compensation].filter(x => x && x.trim()).join('\n');
      const prompt = `Fiche de séance :\n${contexte(f)}\n\nPhase à rédiger : « ${p.titre || 'sans titre'} » (organisation : ${p.organisation || '?'}, durée : ${p.duree || '?'}).\n`
        + (actuel ? `Contenu actuel de la phase :\n${actuel}\n` : '')
        + ($('#ia-notes', m).value.trim() ? `Notes de l’enseignant : ${$('#ia-notes', m).value.trim()}\n` : '')
        + `Rédige le contenu de cette phase pour la fiche. "enseignant" = paragraphes successifs : "action" (ce que fait l’adulte, préciser qui fait quoi en co-enseignement), "question" (question métacognitive entre « »), "texte" (ex. « **Observation diagnostique :** … »). "eleve" = tâches et attendus de l’élève (1 à 3 phrases), "materiel" = liste courte, "compensation" = 2 ou 3 compensations/étayages concrets visant les compétences périphériques.\nFormat : {"organisation": "…", "duree": "…", "enseignant": [{"type": "action", "texte": "…"}], "eleve": ["…"], "materiel": ["…"], "compensation": ["…"]}`;
      albert(prompt, { max_tokens: 1400 }).then(t => {
        const prop = phaseDepuisJSON(parseJSON(t), p);
        finAttente(m);
        $('#ia-res', m).innerHTML = `<h4 style="margin:12px 0 6px">Proposition</h4>${tablePhase(prop)}`;
        const foot = m.querySelector('footer');
        $$('.ajoute', foot).forEach(x => x.remove());
        const add = (l, c, fn) => { const bt = document.createElement('button'); bt.className = 'btn ajoute ' + c; bt.textContent = l; bt.onclick = fn; foot.appendChild(bt); };
        add('Compléter les cases vides', '', () => {
          if (!p.enseignant.some(b => b.texte.trim())) p.enseignant = prop.enseignant;
          ['organisation', 'duree', ...PHASE_LIST_KEYS].forEach(k => { if (!String(p[k] || '').trim()) p[k] = prop[k]; });
          touch(); fermerModale(); renderMain();
        });
        add('Remplacer le contenu', 'plein', () => { Object.assign(p, prop, { id: p.id, titre: p.titre, ouvert: true }); touch(); fermerModale(); renderMain(); });
      }).catch(e => erreurIA(m, e));
    }
  }

  function modaleNotes() {
    const f = cur();
    const m = modale({
      titre: '✨ Préparer une fiche depuis mes notes', large: true,
      corps: `<p class="astuce" style="margin-top:0">Écrivez en vrac : classe, groupes, objectif, jeux ou activités, qui anime quoi, difficultés attendues… Albert propose une fiche complète ; rien n’est enregistré tant que vous n’avez pas validé.</p>
        <textarea class="zone" id="ia-notes" rows="9" placeholder="CP, 3 groupes de 5. Séance 2 sur la dizaine. Atelier 6trouilles niveau 2 avec le maître E, marchande avec moi jusqu’à 30 €, Dobble en autonomie. Gr. 1 compte encore un à un. Finir par un retour : qu’as-tu appris ?">${esc(f ? f.notesRapides : '')}</textarea>
        <div class="grille" style="margin-top:10px">
          <label class="check c12"><input type="radio" name="cible" value="nouvelle" ${f ? '' : 'checked'}> Créer une nouvelle fiche</label>
          ${f ? `<label class="check c12"><input type="radio" name="cible" value="vides" checked> Compléter les champs vides de la fiche ouverte (« ${esc(libelleFiche(f))} »)</label>
          <label class="check c12"><input type="radio" name="cible" value="remplacer"> Remplacer le contenu de la fiche ouverte (l’en-tête est conservé)</label>` : ''}
        </div><div id="ia-res"></div>`,
      boutons: [{ label: 'Fermer', cls: 'discret', onClick: fermerModale }, { label: '✨ Proposer la fiche', cls: 'ia', onClick: go }],
    });
    Dictee.equiper(m);
    function go() {
      const notes = $('#ia-notes', m).value.trim();
      if (!notes) return toast('Écrivez d’abord quelques notes.');
      if (f) { f.notesRapides = notes; save(); }
      $('#ia-res', m).innerHTML = '';
      const cible = $('input[name=cible]:checked', m).value;
      attente(m, 'Albert prépare la fiche (jusqu’à une minute)…');
      const ctx = f && cible !== 'nouvelle' ? `En-tête et contenu déjà saisis :\n${contexte(f)}\n\n` : '';
      const prompt = `${ctx}Notes de l’enseignant :\n${notes}\n\nRédige une fiche de préparation de séance en co-enseignement complète et cohérente, fidèle aux notes (ne pas inventer d’activité contraire aux notes ; compléter avec des propositions réalistes quand une information manque). Les phases suivent la logique : enrôlement – mise en situation, puis activités ou ateliers (titre « Atelier avec [intervenant] – « nom » » ou « Atelier en autonomie – « nom » »), puis consolidation – transfert. Pour des ateliers tournants, écrire dans l’enrôlement les lignes « Rotation 1 : Gr. 1 → …, Gr. 2 → …, Gr. 3 → …. ».
Format : {"groupe": "CP (3 groupes de 5)", "theme": "…", "titre": "…", "domaine": "…", "sequence": "…", "duree": "45 min", "competencesCycle": ["…"], "coeurCible": "…", "competencesSpecifiques": ["…"], "competencesPeripheriques": ["…"], "objectifsSeance": ["…"], "criteresReussite": ["J’ai réussi si je …"], "objectifsGroupes": [{"groupe": "Gr. 1", "texte": "…"}], "phases": [{"titre": "…", "organisation": "classe entière", "duree": "5 min", "enseignant": [{"type": "action", "texte": "…"}, {"type": "question", "texte": "« … »"}], "eleve": ["…"], "materiel": ["…"], "compensation": ["…"]}]}`;
      albert(prompt, { max_tokens: 3500, temperature: 0.35 }).then(t => {
        const j = parseJSON(t);
        const base = cible === 'nouvelle' || !f ? ficheVierge() : clone(f);
        const prop = fusion(base, j, cible);
        finAttente(m);
        $('#ia-res', m).innerHTML = `<h4 style="margin:14px 0 6px">Proposition (aperçu de la fiche)</h4>
          <div class="mini-apercu"><div style="zoom:.5">${renderFiche(prop, { phasesEntieres: false }).replace(' saut-page', '')}</div></div>
          <p class="astuce">Relisez, surtout les compétences du programme. Tout reste modifiable après validation.</p>`;
        const foot = m.querySelector('footer');
        $$('.ajoute', foot).forEach(x => x.remove());
        const bt = document.createElement('button'); bt.className = 'btn plein ajoute';
        bt.textContent = cible === 'nouvelle' || !f ? 'Créer la fiche' : 'Appliquer à la fiche';
        bt.onclick = () => {
          if (cible === 'nouvelle' || !f) { prop.notesRapides = notes; ouvrir(normalize(prop)); }
          else { Object.assign(f, normalize(prop), { id: f.id }); touch(); renderMain(); }
          fermerModale(); toast('Fiche préparée : relisez chaque section.');
        };
        foot.appendChild(bt);
      }).catch(e => erreurIA(m, e));
    }
  }

  // Fusionne la proposition JSON d'Albert dans une fiche
  function fusion(base, j, mode) {
    const f = normalize(base);
    const vide = v => !String(v || '').trim();
    const garderEntete = mode === 'remplacer';
    ['groupe', 'theme', 'titre', 'domaine', 'sequence', 'duree'].forEach(k => {
      if (j[k] && (mode === 'nouvelle' || vide(f[k]))) f[k] = String(j[k]);
    });
    ['coeurCible'].concat(LIST_KEYS).forEach(k => {
      if (j[k] == null) return;
      if (mode !== 'vides' || vide(f[k])) f[k] = asText(j[k]);
    });
    if (Array.isArray(j.objectifsGroupes) && j.objectifsGroupes.length && (mode !== 'vides' || !f.objectifsGroupes.some(g => g.texte.trim())))
      f.objectifsGroupes = j.objectifsGroupes.map(g => ({ groupe: String(g.groupe || ''), texte: String(g.texte || '') }));
    const phasesVides = !f.phases.some(p => p.enseignant.some(b => b.texte.trim()) || p.eleve.trim());
    if (Array.isArray(j.phases) && j.phases.length && (mode !== 'vides' || phasesVides))
      f.phases = j.phases.map(x => phaseDepuisJSON(x));
    if (!garderEntete && mode === 'nouvelle' && !f.referents.length && /math/i.test(f.domaine)) f.referents = [REFS_DEFAUT[0]];
    if (mode === 'nouvelle' && !f.referents.length && /fran|lect|écri|ecri/i.test(f.domaine)) f.referents = [REFS_DEFAUT[1]];
    return f;
  }

  /* ------------------------------------------------------------------ *
   *  Bibliothèque de phases et d'ateliers
   * ------------------------------------------------------------------ */
  const nomPhase = p => { const m = /«\s*(.+?)\s*»/.exec(p.titre || ''); return m ? m[1] : (p.titre || 'Phase sans titre'); };
  function enregistrerBiblio(i) {
    const f = cur(), p = f.phases[i];
    const nom = (prompt('Nom dans la bibliothèque :', nomPhase(p)) || '').trim();
    if (!nom) return;
    const data = clone(p); delete data.id; delete data.ouvert;
    const ex = db.biblio.find(b => b.nom.toLowerCase() === nom.toLowerCase());
    if (ex) {
      if (!confirm(`« ${nom} » existe déjà dans la bibliothèque. Remplacer par cette version ?`)) return;
      ex.phase = data; ex.updatedAt = Date.now(); ex.source = f.theme;
    } else db.biblio.push({ id: uid(), nom, phase: data, source: f.theme, createdAt: Date.now(), updatedAt: Date.now(), usages: 0 });
    save(); renderMain(); toast(`« ${nom} » enregistré dans la bibliothèque.`);
  }
  function modaleBiblio() {
    const f = cur(); if (!f) return;
    let filtre = '';
    const n = f.phases.length;
    const finale = n >= 2 && /^(consolidation|bilan)/i.test(f.phases[n - 1].titre.trim());
    let pos = finale ? n - 1 : n;
    const resume = it => {
      const p = it.phase;
      const premier = (p.enseignant || []).map(b => b.texte).find(t => t && t.trim()) || '';
      return `<div style="font-size:13px;color:#555">${esc(p.titre || '')}${p.organisation || p.duree ? ' · ' + esc([p.organisation, p.duree].filter(Boolean).join(', ')) : ''}</div>
        <div style="font-size:13px;margin-top:2px">${esc(premier.split('\n')[0].slice(0, 140))}</div>`;
    };
    const liste = () => {
      const q = filtre.toLowerCase();
      const items = db.biblio.filter(it => !q || (it.nom + ' ' + it.phase.titre + ' ' + (it.source || '') + ' ' + lines(it.phase.materiel).join(' ')).toLowerCase().includes(q))
        .sort((a, b) => (b.usages || 0) - (a.usages || 0) || a.nom.localeCompare(b.nom, 'fr'));
      return items.length ? `<ul class="prop-liste">${items.map(it => `<li><div style="display:flex;gap:10px;align-items:flex-start;padding:8px 10px;border:1px solid var(--gris-2);border-radius:6px">
          <div style="flex:1"><b>${esc(it.nom)}</b>${it.source ? ` <span class="pastille">${esc(it.source)}</span>` : ''}${resume(it)}</div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end">
            <button class="btn plein petit" data-bi="ins" data-id="${esc(it.id)}">Insérer</button>
            <button class="btn petit" data-bi="ren" data-id="${esc(it.id)}" title="Renommer">✎</button>
            <button class="btn danger petit" data-bi="sup" data-id="${esc(it.id)}" title="Retirer de la bibliothèque">✕</button></div></div></li>`).join('')}</ul>`
        : `<p class="astuce">${db.biblio.length ? 'Aucun résultat.' : 'La bibliothèque est vide : cliquez sur ☆ dans l’en-tête d’une phase pour l’y enregistrer (atelier, rituel d’enrôlement, bilan…).'}</p>`;
    };
    const options = () => `<option value="${n}" ${pos === n ? 'selected' : ''}>à la fin</option>` + f.phases.map((p, i) => `<option value="${i}" ${pos === i ? 'selected' : ''}>avant « ${esc((p.titre || 'phase ' + (i + 1)).slice(0, 60))} »</option>`).join('');
    const m = modale({
      titre: '📚 Bibliothèque de phases et d’ateliers', large: true,
      corps: `<div class="grille" style="margin-bottom:12px">
          <label class="champ c6">Rechercher<input type="text" id="b-q" placeholder="marchande, dobble, enrôlement…"></label>
          <label class="champ c6">Position d’insertion<select id="b-pos">${options()}</select></label></div>
        <div id="b-liste">${liste()}</div>`,
      boutons: [{ label: 'Fermer', cls: 'discret', onClick: fermerModale }],
    });
    $('#b-q', m).oninput = e => { filtre = e.target.value; $('#b-liste', m).innerHTML = liste(); };
    $('#b-pos', m).onchange = e => { pos = +e.target.value; };
    $('#b-liste', m).onclick = e => {
      const b = e.target.closest('[data-bi]'); if (!b) return;
      const it = db.biblio.find(x => x.id === b.dataset.id); if (!it) return;
      if (b.dataset.bi === 'ins') {
        const p = Object.assign(phase(), clone(it.phase), { id: uid(), ouvert: true });
        PHASE_LIST_KEYS.forEach(k => { p[k] = asText(p[k]); });
        f.phases.splice(pos, 0, p); it.usages = (it.usages || 0) + 1;
        touch(); fermerModale(); section = 'deroule'; vue = 'saisie'; renderMain();
        const el = $$('[data-pid]').find(el => el.dataset.pid === p.id); if (el) el.scrollIntoView({ block: 'center' });
        toast(`« ${it.nom} » inséré : adaptez l’intervenant, l’organisation et la durée si besoin.`);
      } else if (b.dataset.bi === 'ren') {
        const nom = (prompt('Nouveau nom :', it.nom) || '').trim();
        if (nom) { it.nom = nom; save(); $('#b-liste', m).innerHTML = liste(); }
      } else if (b.dataset.bi === 'sup') {
        if (confirm(`Retirer « ${it.nom} » de la bibliothèque ? (les fiches qui l’utilisent ne changent pas)`)) {
          db.biblio = db.biblio.filter(x => x !== it); save(); $('#b-liste', m).innerHTML = liste();
        }
      }
    };
  }

  /* ------------------------------------------------------------------ *
   *  Séance suivante proposée par Albert
   * ------------------------------------------------------------------ */
  function ficheCompacte(f) {
    return JSON.stringify({
      titre: f.titre, coeurCible: f.coeurCible, competencesSpecifiques: lines(f.competencesSpecifiques),
      competencesPeripheriques: lines(f.competencesPeripheriques), objectifsSeance: lines(f.objectifsSeance),
      criteresReussite: lines(f.criteresReussite), objectifsGroupes: f.objectifsGroupes,
      phases: f.phases.map(p => ({ titre: p.titre, organisation: p.organisation, duree: p.duree, enseignant: p.enseignant.filter(b => b.texte.trim()), eleve: lines(p.eleve), materiel: lines(p.materiel), compensation: lines(p.compensation) })),
    });
  }
  function modaleSuivanteIA() {
    const f = cur(); if (!f) return;
    const q = seqDe(f), k = parseInt(f.numero, 10);
    if (q && !isNaN(k) && q.plan[k] && !ficheDeLigne(q.plan[k])) { db.currentSeqId = q.id; return iaFichePlan(q, k); }
    const { n: base, rot } = baseSuivante(f);
    const constats = [f.observation.trim(), f.notes.trim()].filter(Boolean).join('\n');
    const m = modale({
      titre: `✨ Préparer la séance ${esc(base.numero)} à partir de la séance ${esc(f.numero)}`, large: true,
      corps: `<p class="astuce" style="margin-top:0">Albert garde l’en-tête, les référents et la structure, et fait progresser les objectifs, les ateliers et les étayages selon vos constats. Rien n’est créé avant votre validation.</p>
        <label class="champ">Constats de la séance ${esc(f.numero)} et intentions pour la suivante
          <textarea class="zone" id="s-constats" rows="6" placeholder="ex. : Gr. 1 compte encore un à un, a besoin de la cagette pour grouper ; Gr. 3 a fini vite à la marchande, passer aux prix jusqu’à 50 € ; règle du Dobble acquise.">${esc(constats)}</textarea></label>
        <div class="grille" style="margin-top:10px">
          <label class="champ c4">Date de la séance ${esc(base.numero)}<input type="date" id="s-date"></label>
          <div class="c8" style="align-self:end">
            <label class="check"><input type="checkbox" id="s-ateliers" checked> Garder les mêmes ateliers en faisant évoluer leur niveau</label>
            <label class="check"><input type="checkbox" id="s-desetayage" checked> Prévoir le désétayage pour les groupes qui ont réussi</label></div>
        </div>
        ${rot ? `<p class="astuce">Rotations poursuivies automatiquement (chaque groupe commence par l’atelier qu’il n’a pas encore fait) :<br>${rot.map(esc).join('<br>')}</p>` : ''}
        <div id="ia-res"></div>`,
      boutons: [{ label: 'Fermer', cls: 'discret', onClick: fermerModale },
        { label: 'Copie simple', cls: '', onClick: mm => { base.date = $('#s-date', mm).value; fermerModale(); ouvrir(base); toast(`Séance ${base.numero} créée (copie${rot ? ', rotations poursuivies' : ''}).`); } },
        { label: '✨ Proposer la séance', cls: 'ia', onClick: go }],
    });
    Dictee.equiper(m);
    const dateVal = () => $('#s-date', m).value;
    function go() {
      const notes = $('#s-constats', m).value.trim();
      if (notes && notes !== constats) { f.notes = f.notes.trim() ? f.notes : notes; save(); }
      $('#ia-res', m).innerHTML = '';
      attente(m, 'Albert prépare la séance suivante (jusqu’à une minute)…');
      const prompt = `En-tête de la séquence :\n${contexte(f, { phases: false })}\n\nFiche complète de la séance ${f.numero} (JSON) :\n${ficheCompacte(f)}\n\n`
        + `Constats après la séance ${f.numero} et intentions de l’enseignant :\n${notes || '(aucun constat noté : proposer une progression prudente)'}\n\n`
        + `Rédige la séance ${base.numero} de la même séquence. Règles :\n`
        + `- même déroulé général (enrôlement, ${$('#s-ateliers', m).checked ? 'mêmes ateliers avec un niveau ou une variable didactique qui évolue (nombres plus grands, nouvelle contrainte, nouveau rôle d’élève)' : 'activités renouvelées au service du même cœur de cible'}, consolidation) ;\n`
        + `- tenir compte des constats groupe par groupe ; ${$('#s-desetayage', m).checked ? 'réduire l’étayage (désétayage) pour les groupes qui ont réussi, le maintenir ou l’adapter pour les autres ;' : ''}\n`
        + `- l’enrôlement rappelle ce qui a été appris à la séance précédente ;\n`
        + (rot ? `- recopier exactement ces lignes de rotation dans l’enrôlement : ${rot.join(' ')}\n` : '')
        + `- "changements" = 3 à 6 phrases courtes qui résument ce qui change par rapport à la séance ${f.numero} et pourquoi.\n`
        + `Format : {"titre": "…", "coeurCible": "…", "competencesSpecifiques": ["…"], "competencesPeripheriques": ["…"], "objectifsSeance": ["…"], "criteresReussite": ["J’ai réussi si je …"], "objectifsGroupes": [{"groupe": "Gr. 1", "texte": "…"}], "phases": [{"titre": "…", "organisation": "…", "duree": "…", "enseignant": [{"type": "action", "texte": "…"}], "eleve": ["…"], "materiel": ["…"], "compensation": ["…"]}], "changements": ["…"]}`;
      albert(prompt, { max_tokens: 3800, temperature: 0.35 }).then(t => {
        const j = parseJSON(t);
        const prop = clone(base);
        ['titre', 'coeurCible'].forEach(k => { if (j[k]) prop[k] = String(j[k]); });
        LIST_KEYS.filter(k => k !== 'competencesCycle').forEach(k => { if (j[k] != null) prop[k] = asText(j[k]); });
        if (Array.isArray(j.objectifsGroupes) && j.objectifsGroupes.length) prop.objectifsGroupes = j.objectifsGroupes.map(g => ({ groupe: String(g.groupe || ''), texte: String(g.texte || '') }));
        if (Array.isArray(j.phases) && j.phases.length) prop.phases = j.phases.map(x => phaseDepuisJSON(x));
        if (rot) remplacerRotations(prop, rot);
        prop.date = dateVal();
        const fiche = normalize(prop);
        const chg = (j.changements || []).map(x => String(x).trim()).filter(Boolean);
        finAttente(m);
        $('#ia-res', m).innerHTML = `${chg.length ? `<h4 style="margin:14px 0 6px">Ce qui change</h4><ul style="margin:0 0 10px;padding-left:20px">${chg.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
          <h4 style="margin:10px 0 6px">Aperçu de la séance ${esc(fiche.numero)}</h4>
          <div class="mini-apercu"><div style="zoom:.5">${renderFiche(fiche, { phasesEntieres: false }).replace(' saut-page', '')}</div></div>`;
        const foot = m.querySelector('footer');
        $$('.ajoute', foot).forEach(x => x.remove());
        const bt = document.createElement('button'); bt.className = 'btn plein ajoute'; bt.textContent = `Créer la séance ${fiche.numero}`;
        bt.onclick = () => { fermerModale(); ouvrir(fiche); toast('Séance créée : relisez chaque section.'); };
        foot.appendChild(bt);
      }).catch(e => erreurIA(m, e));
    }
  }

  /* ------------------------------------------------------------------ *
   *  Séquences : cadre commun + plan + fiches à la demande
   * ------------------------------------------------------------------ */
  const MODALITES_DESC = {
    'ateliers': 'ateliers : groupes tournants, un atelier par adulte et au moins un atelier en autonomie',
    'un-enseigne-un-observe': 'un adulte conduit la séance, l’autre observe des élèves ciblés avec une grille',
    'un-enseigne-un-aide': 'un adulte conduit, l’autre circule et étaye les élèves qui en ont besoin',
    'parallele': 'classe partagée en deux groupes hétérogènes, chaque adulte fait la même séance avec un groupe',
    'alternatif': 'un adulte prend un petit groupe de besoin (pré-enseignement ou reprise), l’autre le reste de la classe',
    'tandem': 'les deux adultes conduisent ensemble (modelage à deux voix, dialogue, jeux de rôle)',
  };
  const LIB_MODALITES = Object.fromEntries(MODALITES.filter(m => m[0]).map(m => [m[0], m[1].replace(/ \(.*\)$/, '')]));
  const curSeq = () => db.sequences.find(q => q.id === db.currentSeqId) || null;
  const seqDe = f => f && f.sequenceId ? db.sequences.find(q => q.id === f.sequenceId) || null : null;

  function sequenceVierge(f) {
    return normSeq({
      nom: f ? f.sequence : '', theme: f ? f.theme : '', groupe: f ? f.groupe : '', domaine: f ? f.domaine : '', duree: f ? f.duree : '45 min',
      intervenants: f ? f.intervenants : db.settings.intervenants, modalite: f ? f.modalite : '',
      referents: f ? clone(f.referents) : [], competencesCycle: f ? f.competencesCycle : '', coeurCible: f ? f.coeurCible : '',
      postes: f ? lines(f.intervenants).concat(['autonomie']).join('\n') : '', rotations: 2, intentions: '', nbSeances: 6, plan: [],
    });
  }
  function normSeq(q) {
    q.id = q.id || uid(); q.createdAt = q.createdAt || Date.now();
    ['nom', 'theme', 'groupe', 'domaine', 'duree', 'modalite', 'coeurCible', 'intentions'].forEach(k => { q[k] = q[k] == null ? '' : String(q[k]); });
    q.intervenants = asText(q.intervenants); q.competencesCycle = asText(q.competencesCycle); q.postes = asText(q.postes);
    q.referents = Array.isArray(q.referents) ? q.referents.map(String) : [];
    q.rotations = Math.max(1, parseInt(q.rotations, 10) || 2);
    q.nbSeances = Math.max(1, parseInt(q.nbSeances, 10) || (q.plan || []).length || 6);
    q.plan = (Array.isArray(q.plan) ? q.plan : []).map(r => ({
      titre: String(r.titre || ''), date: String(r.date || ''), objectif: String(r.objectif || ''), modalite: String(r.modalite || ''),
      evolution: String(r.evolution || ''), activites: String(r.activites || ''), ficheId: r.ficheId || null,
    }));
    return q;
  }
  db.sequences = (Array.isArray(db.sequences) ? db.sequences : []).map(normSeq);

  // Rotations calculées sur toute la séquence : les séances en ateliers enchaînent le cycle.
  function rotationsPlan(q) {
    const postes = lines(q.postes), n = postes.length, R = q.rotations;
    let dec = 0;
    return q.plan.map(r => {
      if (r.modalite !== 'ateliers' || n < 2) return null;
      const out = [];
      for (let j = 0; j < R; j++) out.push(`Rotation ${j + 1} : ${postes.map((_, g) => `Gr. ${g + 1} → ${court(postes[(g + dec + j) % n]) || 'autonomie'}`).join(', ')}.`);
      dec += R;
      return out;
    });
  }
  const ficheDeLigne = r => r && r.ficheId ? db.fiches.find(f => f.id === r.ficheId) || null : null;
  function heritage(q) {
    return {
      groupe: q.groupe, theme: q.theme, sequence: q.nom, domaine: q.domaine, duree: q.duree, total: String(q.plan.length),
      intervenants: q.intervenants, referents: clone(q.referents), competencesCycle: q.competencesCycle, coeurCible: q.coeurCible, sequenceId: q.id,
    };
  }
  const tailleGroupe = q => { const m = /de\s*(\d+)/i.exec(q.groupe || ''); return m ? m[1] : ''; };

  function squeletteFiche(q, i) {
    const r = q.plan[i], rot = rotationsPlan(q)[i];
    const f = ficheVierge();
    Object.assign(f, heritage(q), { numero: String(i + 1), titre: r.titre, date: r.date, modalite: r.modalite || q.modalite, objectifsSeance: r.objectif });
    const inter = lines(q.intervenants), t = tailleGroupe(q);
    const enrol = phase('Enrôlement – mise en situation', 'classe entière', '5 min');
    enrol.enseignant = [{ type: 'action', texte: i > 0 ? 'Rappeler ce qui a été appris à la séance précédente.' : '' }];
    const fin = phase('Consolidation – transfert', 'classe entière', '5 min');
    fin.enseignant = [{ type: 'question', texte: '« Qu’est-ce que tu as appris aujourd’hui ? »' }];
    let milieu = [];
    if (f.modalite === 'ateliers' && lines(q.postes).length >= 2) {
      if (rot) enrol.enseignant.push({ type: 'texte', texte: rot.join('\n') });
      milieu = lines(q.postes).map(p => phase(p === 'autonomie' ? 'Atelier en autonomie – « … »' : `Atelier avec ${p} – « … »`, t ? `groupe de ${t}` : 'groupe', q.rotations > 1 ? `${q.rotations} × 15 min` : '15 min'));
    } else if (f.modalite === 'parallele') {
      milieu = [phase(`Enseignement en parallèle – groupe A avec ${inter[0] || '…'}`, 'demi-classe', ''), phase(`Enseignement en parallèle – groupe B avec ${inter[1] || '…'}`, 'demi-classe', '')];
    } else if (f.modalite === 'alternatif') {
      milieu = [phase(`Petit groupe de besoin avec ${inter[1] || '…'}`, 'groupe de besoin', ''), phase(`Groupe classe avec ${inter[0] || '…'}`, 'classe', '')];
    } else {
      milieu = [phase('Découverte – recherche', 'classe entière', ''), phase('Mise en commun – institutionnalisation', 'classe entière', '')];
    }
    f.phases = [enrol, ...milieu, fin];
    return normalize(f);
  }

  /* ---- vue ---- */
  function renderSequence() {
    const f = cur();
    if (!db.currentSeqId && seqDe(f)) db.currentSeqId = f.sequenceId;
    const q = curSeq();
    const choix = `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:16px">
      <select id="seq-choix" style="padding:7px 10px;border:1px solid var(--gris-3);border-radius:6px;min-width:260px">
        ${db.sequences.length ? db.sequences.map(x => `<option value="${esc(x.id)}" ${q && x.id === q.id ? 'selected' : ''}>${esc((x.theme ? x.theme + ' — ' : '') + (x.nom || 'Séquence sans nom'))}</option>`).join('') : '<option value="">Aucune séquence</option>'}
      </select>
      <button class="btn petit" data-act="seq-nouvelle">＋ Nouvelle séquence</button>
      ${f && !seqDe(f) ? `<button class="btn petit" data-act="seq-depuis-fiche">Créer la séquence de la fiche ouverte</button>` : ''}
      ${q ? `<button class="btn danger petit" data-act="seq-suppr" style="margin-left:auto">Supprimer la séquence</button>` : ''}
    </div>`;
    if (!q) {
      main.innerHTML = `<h1>Séquence</h1><p class="sous">Saisissez une fois le cadre commun, faites proposer le plan, puis créez chaque fiche au moment de la préparer.</p>${choix}`;
      return;
    }
    const rots = rotationsPlan(q);
    const liees = q.plan.filter(r => ficheDeLigne(r)).length;
    const derniere = q.plan.reduce((a, r, i) => ficheDeLigne(r) ? i : a, -1);
    const sch = (label, key, o = {}) => {
      const v = esc(Array.isArray(q[key]) ? '' : q[key]);
      const inp = o.area ? `<textarea data-s="${key}" rows="${o.rows || 3}" ${o.nodictee ? 'data-nodictee' : ''} placeholder="${esc(o.ph || '')}">${v}</textarea>`
        : o.select ? `<select data-s="${key}">${o.select.map(([a, b]) => `<option value="${esc(a)}" ${a === q[key] ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>`
        : `<input type="${o.type || 'text'}" data-s="${key}" value="${v}" placeholder="${esc(o.ph || '')}">`;
      return `<label class="champ ${o.c || 'c6'}">${label}${o.aide ? `<small>${o.aide}</small>` : ''}${inp}</label>`;
    };
    main.innerHTML = `<h1>Séquence</h1><p class="sous">Cadre commun hérité par chaque fiche · plan séance par séance · fiches créées à la demande</p>${choix}
    <div class="carte"><h3>Cadre de la séquence <span class="actions">${liees ? `<button class="btn petit" data-act="seq-propager">Appliquer le cadre aux ${liees} fiche(s) créée(s)</button>` : ''}</span></h3><div class="grille">
      ${sch('Thème / projet', 'theme', { c: 'c4', ph: 'Les nombres en jeux' })}
      ${sch('Séquence', 'nom', { c: 'c5', ph: 'Construire le nombre en ateliers' })}
      ${sch('Durée d’une séance', 'duree', { c: 'c3', ph: '45 min' })}
      ${sch('Groupe', 'groupe', { c: 'c4', ph: 'CP (3 groupes de 5)' })}
      ${sch('Domaine', 'domaine', { c: 'c5', ph: 'mathématiques – nombres' })}
      ${sch('Nombre de séances', 'nbSeances', { c: 'c3', type: 'number' })}
      ${sch('Objectif d’apprentissage « cœur de cible »', 'coeurCible', { c: 'c12', area: true, rows: 2, nodictee: true })}
      ${sch('Compétences du cycle travaillées', 'competencesCycle', { c: 'c6', area: true, rows: 3, aide: 'une par ligne', nodictee: true })}
      ${sch('Référents théoriques', 'referentsTxt', { c: 'c6', area: true, rows: 3, aide: 'une ligne vide entre deux référents', nodictee: true })}
      ${sch('Intervenants', 'intervenants', { c: 'c4', area: true, rows: 3, aide: 'un par ligne', nodictee: true })}
      ${sch('Postes des séances en ateliers', 'postes', { c: 'c4', area: true, rows: 3, aide: 'un par groupe : « le maître E », « la maîtresse », « autonomie »', nodictee: true })}
      ${sch('Rotations par séance en ateliers', 'rotations', { c: 'c4', type: 'number', aide: 'les rotations s’enchaînent d’une séance à l’autre' })}
      ${sch('Intentions pour la séquence (en vrac)', 'intentions', { c: 'c12', area: true, rows: 4, ph: 'progression des nombres 10 → 20 → 50 → 100, jeux 6trouilles niveaux 1 à 3, la marchande, évaluation finale en atelier…', aide: 'Albert s’en sert pour proposer le plan' })}
    </div></div>
    <div class="carte"><h3>Plan de séquence <span class="actions">
        ${btnIA('seq-plan', q.plan.length ? 'Proposer / compléter le plan' : 'Proposer le plan')}
        ${derniere >= 0 && derniere < q.plan.length - 1 ? btnIA('seq-reajuster', 'Réajuster les séances à venir') : ''}
        <button class="btn petit" data-act="seq-ligne">＋ Séance</button>
        <button class="btn petit" data-act="seq-imprimer">⤓ Imprimer le plan</button></span></h3>
      ${q.plan.length ? `<div style="overflow:auto"><table class="rot-table plan-edit">
        <tr><th style="width:34px">N°</th><th style="width:118px">Date</th><th>Séance</th><th>Objectif</th><th style="width:150px">Co-enseignement</th><th>Ce qui évolue – activités</th><th style="width:150px">Fiche</th></tr>
        ${q.plan.map((r, i) => { const fi = ficheDeLigne(r); return `<tr>
          <td style="text-align:center">${i + 1}<br><button class="btn discret petit" data-act="seq-ligne-suppr" data-i="${i}" title="Retirer la ligne">✕</button></td>
          <td><input type="date" data-r="${i}" data-rf="date" value="${esc(r.date)}"></td>
          <td><textarea data-nodictee data-r="${i}" data-rf="titre" rows="2">${esc(r.titre)}</textarea></td>
          <td><textarea data-nodictee data-r="${i}" data-rf="objectif" rows="2">${esc(r.objectif)}</textarea></td>
          <td><select data-r="${i}" data-rf="modalite" style="width:100%">${MODALITES.map(([a, b]) => `<option value="${a}" ${a === r.modalite ? 'selected' : ''}>${esc(b.replace(/ \(.*\)$/, ''))}</option>`).join('')}</select></td>
          <td><textarea data-nodictee data-r="${i}" data-rf="evolution" rows="2" placeholder="ce qui évolue">${esc(r.evolution)}</textarea>
              <textarea data-nodictee data-r="${i}" data-rf="activites" rows="2" placeholder="activités / ateliers" style="margin-top:4px">${esc(r.activites)}</textarea>
              ${rots[i] ? `<div class="astuce" style="font-size:12px">${rots[i].map(esc).join('<br>')}</div>` : ''}</td>
          <td>${fi ? `<button class="btn petit" data-act="seq-ouvrir" data-i="${i}">Ouvrir</button>${(fi.observation || fi.notes).trim() ? '<div class="astuce" style="font-size:12px">✓ observations notées</div>' : ''}`
            : `<button class="btn ia petit" data-ai="seq-fiche:${i}">✨ Préparer</button><button class="btn petit" data-act="seq-fiche-vide" data-i="${i}" style="margin-top:4px">Fiche vide</button>`}</td>
        </tr>`; }).join('')}
      </table></div>` : '<p class="astuce">Aucune séance au plan : « ✨ Proposer le plan » à partir du cadre et de vos intentions, ou « ＋ Séance ».</p>'}
    </div>`;
    $('[data-s="referentsTxt"]', main).value = q.referents.join('\n\n');
    Dictee.equiper(main);
    $$('textarea', main).forEach(autoHauteur);
  }

  function onSeqInput(e) {
    const t = e.target, q = curSeq(); if (!q) return false;
    if (t.dataset.s) {
      const k = t.dataset.s;
      if (k === 'referentsTxt') q.referents = t.value.split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
      else if (k === 'rotations' || k === 'nbSeances') q[k] = Math.max(1, parseInt(t.value, 10) || 1);
      else q[k] = t.value;
      save();
      if (k === 'nbSeances' && e.type === 'change') { ajusterLignes(q); renderSequence(); }
      if ((k === 'postes' || k === 'rotations') && e.type === 'change') renderSequence();
      return true;
    }
    if (t.dataset.r !== undefined) {
      const r = q.plan[+t.dataset.r]; r[t.dataset.rf] = t.value; save();
      const fi = ficheDeLigne(r);
      if (fi && ['titre', 'date'].includes(t.dataset.rf)) { fi[t.dataset.rf] = t.value; fi.updatedAt = Date.now(); }
      if (t.dataset.rf === 'modalite') renderSequence();
      return true;
    }
    return false;
  }

  function ouvrirDepuisPlan(q, i, f) {
    q.plan[i].ficheId = f.id;
    db.fiches.push(f); db.currentId = f.id; section = 'entete'; vue = 'saisie'; save(); renderMain();
  }

  function ajusterLignes(q) {
    while (q.plan.length < q.nbSeances) q.plan.push(normSeq({ plan: [{}] }).plan[0]);
  }

  function cadreTexte(q) {
    const L = [];
    const add = (k, v) => { if (v && String(v).trim()) L.push(`${k} : ${String(v).trim()}`); };
    add('Groupe / classe', q.groupe); add('Thème', q.theme); add('Séquence', q.nom); add('Domaine', q.domaine); add('Durée d’une séance', q.duree);
    add('Intervenants', lines(q.intervenants).join(', '));
    add('Objectif cœur de cible de la séquence', q.coeurCible); add('Compétences du cycle', lines(q.competencesCycle).join(' ; '));
    if (lines(q.postes).length >= 2) add('Postes des séances en ateliers', lines(q.postes).join(', '));
    return L.join('\n');
  }
  const planTexte = (q, courant) => q.plan.map((r, i) => `${i + 1}${i === courant ? ' (SÉANCE À RÉDIGER)' : ''}. ${r.titre || '?'} — objectif : ${r.objectif || '?'} — co-enseignement : ${LIB_MODALITES[r.modalite] || 'non précisé'} — évolution : ${r.evolution || '-'} — activités : ${r.activites || '-'}`).join('\n');
  const listeModalites = () => Object.entries(MODALITES_DESC).map(([k, v]) => `"${k}" = ${v}`).join(' ; ');

  function iaPlan(q) {
    ajusterLignes(q);
    const remplies = q.plan.filter(r => r.titre.trim() || r.objectif.trim()).length;
    const m = modale({ titre: '✨ Plan de séquence', large: true, corps: `<p class="astuce" style="margin-top:0">${remplies ? `Les ${remplies} ligne(s) déjà remplie(s) seront gardées ; Albert complète les autres.` : `Albert propose ${q.plan.length} séances à partir du cadre et de vos intentions.`}</p><div id="ia-res"></div>`, boutons: [{ label: 'Fermer', cls: 'discret', onClick: fermerModale }] });
    attente(m, 'Albert construit le plan (jusqu’à une minute)…');
    const prompt = `Cadre de la séquence :\n${cadreTexte(q)}\n\nIntentions de l’enseignant :\n${q.intentions.trim() || '(aucune)'}\n\n`
      + (remplies ? `Plan actuel (garder les lignes remplies telles quelles, compléter les autres) :\n${planTexte(q)}\n\n` : '')
      + `Propose le plan de ${q.plan.length} séances de cette séquence en co-enseignement. Règles :\n`
      + `- progression explicite : découverte, entraînement, réinvestissement, puis évaluation en fin de séquence ;\n`
      + `- une variable didactique qui évolue de façon régulière (taille des nombres, complexité, autonomie demandée) : la nommer dans "evolution" ;\n`
      + `- désétayage progressif d’une séance à l’autre ;\n`
      + `- choisir pour chaque séance la forme de co-enseignement la plus utile parmi : ${listeModalites()} ;\n`
      + `- "activites" = les activités ou ateliers de la séance en une phrase (noms de jeux entre « »).\n`
      + `Format : {"seances": [{"titre": "…", "objectif": "…", "modalite": "ateliers", "evolution": "…", "activites": "…"}]}`;
    albert(prompt, { max_tokens: 3000, temperature: 0.35 }).then(t => {
      const S = (parseJSON(t).seances || []).filter(x => x && (x.titre || x.objectif));
      if (!S.length) throw new Error('aucune séance proposée');
      const prop = q.plan.map((r, i) => {
        if (r.titre.trim() || r.objectif.trim() || !S[i]) return r;
        return Object.assign({}, r, { titre: String(S[i].titre || ''), objectif: String(S[i].objectif || ''), modalite: MODALITES_DESC[S[i].modalite] ? S[i].modalite : '', evolution: String(S[i].evolution || ''), activites: String(S[i].activites || '') });
      });
      finAttente(m);
      $('#ia-res', m).innerHTML = `<div class="mini-apercu"><div style="zoom:.62">${renderPlan(Object.assign({}, q, { plan: prop }), { modalites: LIB_MODALITES, rotations: rotationsPlan(Object.assign({}, q, { plan: prop })) })}</div></div>`;
      const foot = m.querySelector('footer');
      const bt = document.createElement('button'); bt.className = 'btn plein'; bt.textContent = 'Utiliser ce plan';
      bt.onclick = () => { q.plan = prop; save(); fermerModale(); renderMain(); toast('Plan enregistré : modifiez librement chaque ligne.'); };
      foot.appendChild(bt);
    }).catch(e => erreurIA(m, e));
  }

  function iaReajuster(q) {
    const derniere = q.plan.reduce((a, r, i) => ficheDeLigne(r) ? i : a, -1);
    const faites = q.plan.slice(0, derniere + 1).map((r, i) => { const fi = ficheDeLigne(r); return fi && (fi.observation + fi.notes).trim() ? `Séance ${i + 1} : ${[fi.observation, fi.notes].filter(x => x.trim()).join(' / ')}` : null; }).filter(Boolean);
    const m = modale({
      titre: '✨ Réajuster les séances à venir', large: true,
      corps: `<label class="champ">Constats des séances déjà faites<textarea class="zone" id="rj-c" rows="5">${esc(faites.join('\n'))}</textarea><small>repris des cases Observation et Notes des fiches : complétez si besoin</small></label><div id="ia-res"></div>`,
      boutons: [{ label: 'Fermer', cls: 'discret', onClick: fermerModale }, { label: '✨ Proposer', cls: 'ia', onClick: go }],
    });
    Dictee.equiper(m);
    function go() {
      $('#ia-res', m).innerHTML = ''; attente(m);
      const n0 = derniere + 1;
      const prompt = `Cadre de la séquence :\n${cadreTexte(q)}\n\nPlan actuel :\n${planTexte(q)}\n\nConstats des séances 1 à ${n0} :\n${$('#rj-c', m).value.trim() || '(aucun)'}\n\n`
        + `Réajuste uniquement les séances ${n0 + 1} à ${q.plan.length} pour tenir compte des constats (ralentir, reprendre, accélérer, changer de forme de co-enseignement si utile parmi : ${listeModalites()}). Ne modifie une séance que si c’est utile ; "raison" explique en une phrase courte.\n`
        + `Format : {"seances": [{"n": ${n0 + 1}, "titre": "…", "objectif": "…", "modalite": "…", "evolution": "…", "activites": "…", "raison": "…"}]}`;
      albert(prompt, { max_tokens: 2500 }).then(t => {
        const S = (parseJSON(t).seances || []).filter(x => x && +x.n > n0 && +x.n <= q.plan.length);
        finAttente(m);
        if (!S.length) { $('#ia-res', m).innerHTML = '<p>Albert ne propose aucun changement : le plan reste adapté.</p>'; return; }
        $('#ia-res', m).innerHTML = `<ul class="prop-liste" style="margin-top:12px">${S.map((x, k) => { const r = q.plan[x.n - 1]; return `<li><label><input type="checkbox" data-k="${k}" checked><span><b>Séance ${x.n}</b> — ${esc(x.titre || r.titre)}<br><small>Objectif : ${esc(x.objectif || r.objectif)} · ${esc(LIB_MODALITES[x.modalite] || LIB_MODALITES[r.modalite] || '')}<br>${esc(x.evolution || '')} ${esc(x.activites || '')}</small><br><i style="color:#5a2fc2">${esc(x.raison || '')}</i><br><small style="color:#888">Avant : ${esc(r.titre)} — ${esc(r.objectif)}</small></span></label></li>`; }).join('')}</ul>`;
        const foot = m.querySelector('footer'); $$('.ajoute', foot).forEach(x => x.remove());
        const bt = document.createElement('button'); bt.className = 'btn plein ajoute'; bt.textContent = 'Appliquer la sélection';
        bt.onclick = () => {
          $$('[data-k]', m).filter(c => c.checked).forEach(c => {
            const x = S[+c.dataset.k], r = q.plan[x.n - 1];
            ['titre', 'objectif', 'evolution', 'activites'].forEach(k => { if (x[k]) r[k] = String(x[k]); });
            if (MODALITES_DESC[x.modalite]) r.modalite = x.modalite;
          });
          save(); fermerModale(); renderMain(); toast('Plan réajusté.');
        };
        foot.appendChild(bt);
      }).catch(e => erreurIA(m, e));
    }
  }

  function iaFichePlan(q, i) {
    const r = q.plan[i];
    const base = squeletteFiche(q, i);
    const rot = rotationsPlan(q)[i];
    const prec = i > 0 ? ficheDeLigne(q.plan[i - 1]) : null;
    const constats = prec ? [prec.observation, prec.notes].filter(x => x.trim()).join('\n') : '';
    const nomsBiblio = db.biblio.filter(it => (r.activites + ' ' + r.titre).toLowerCase().includes(it.nom.toLowerCase()));
    const m = modale({
      titre: `✨ Préparer la séance ${i + 1} : ${esc(r.titre || 'sans titre')}`, large: true,
      corps: `<p class="astuce" style="margin-top:0">${esc(LIB_MODALITES[r.modalite] || 'Forme de co-enseignement non précisée')} · ${esc(r.objectif || '')}</p>
        <label class="champ">${prec ? `Constats de la séance ${i}` : 'Précisions pour cette séance'} <small>facultatif</small><textarea class="zone" id="fp-c" rows="4">${esc(constats)}</textarea></label>
        ${nomsBiblio.length ? `<p class="astuce">Ateliers repris de la bibliothèque : ${nomsBiblio.map(it => '« ' + esc(it.nom) + ' »').join(', ')}</p>` : ''}
        ${rot ? `<p class="astuce">Rotations (calculées sur la séquence) :<br>${rot.map(esc).join('<br>')}</p>` : ''}
        <div id="ia-res"></div>`,
      boutons: [{ label: 'Fermer', cls: 'discret', onClick: fermerModale },
        { label: 'Fiche vide', cls: '', onClick: () => { fermerModale(); ouvrirDepuisPlan(q, i, base); } },
        { label: '✨ Proposer la fiche', cls: 'ia', onClick: go }],
    });
    Dictee.equiper(m);
    function go() {
      $('#ia-res', m).innerHTML = ''; attente(m, 'Albert rédige la fiche (jusqu’à une minute)…');
      const c = $('#fp-c', m).value.trim();
      const prompt = `Cadre de la séquence :\n${cadreTexte(q)}\n\nPlan de la séquence :\n${planTexte(q, i)}\n\n`
        + `Forme de co-enseignement de la séance ${i + 1} : ${MODALITES_DESC[r.modalite] || 'au choix, la plus utile'}.\n`
        + (prec ? `Fiche de la séance ${i} (JSON) :\n${ficheCompacte(prec)}\n\n` : '')
        + (c ? `${prec ? `Constats après la séance ${i}` : 'Précisions de l’enseignant'} :\n${c}\n\n` : '')
        + (nomsBiblio.length ? `Ateliers déjà rédigés à reprendre en les adaptant au niveau de la séance (JSON) :\n${JSON.stringify(nomsBiblio.map(it => it.phase))}\n\n` : '')
        + `Rédige la fiche de la séance ${i + 1}, cohérente avec le plan (objectif, ce qui évolue, activités) et avec la séance précédente. L’enrôlement rappelle ce qui a été appris avant. Préciser dans chaque phase qui fait quoi parmi les intervenants. Les objectifs par groupe différencient l’étayage (Gr. 1 = besoin d’aide le plus fort).\n`
        + (rot ? `Recopier exactement ces lignes de rotation dans l’enrôlement : ${rot.join(' ')}\n` : '')
        + `Format : {"titre": "…", "competencesSpecifiques": ["…"], "competencesPeripheriques": ["…"], "objectifsSeance": ["…"], "criteresReussite": ["J’ai réussi si je …"], "objectifsGroupes": [{"groupe": "Gr. 1", "texte": "…"}], "phases": [{"titre": "…", "organisation": "…", "duree": "…", "enseignant": [{"type": "action", "texte": "…"}, {"type": "question", "texte": "« … »"}], "eleve": ["…"], "materiel": ["…"], "compensation": ["…"]}]}`;
      albert(prompt, { max_tokens: 3800, temperature: 0.35 }).then(t => {
        const j = parseJSON(t);
        const prop = clone(base);
        if (j.titre && !r.titre.trim()) prop.titre = String(j.titre);
        ['competencesSpecifiques', 'competencesPeripheriques', 'objectifsSeance', 'criteresReussite'].forEach(k => { if (j[k] != null) prop[k] = asText(j[k]); });
        if (Array.isArray(j.objectifsGroupes) && j.objectifsGroupes.length) prop.objectifsGroupes = j.objectifsGroupes.map(g => ({ groupe: String(g.groupe || ''), texte: String(g.texte || '') }));
        if (Array.isArray(j.phases) && j.phases.length) prop.phases = j.phases.map(x => phaseDepuisJSON(x));
        if (rot) remplacerRotations(prop, rot);
        const fiche = normalize(prop);
        finAttente(m);
        $('#ia-res', m).innerHTML = `<h4 style="margin:12px 0 6px">Aperçu</h4><div class="mini-apercu"><div style="zoom:.5">${renderFiche(fiche, { phasesEntieres: false }).replace(' saut-page', '')}</div></div>`;
        const foot = m.querySelector('footer'); $$('.ajoute', foot).forEach(x => x.remove());
        const bt = document.createElement('button'); bt.className = 'btn plein ajoute'; bt.textContent = `Créer la fiche de la séance ${i + 1}`;
        bt.onclick = () => { fermerModale(); ouvrirDepuisPlan(q, i, fiche); toast('Fiche créée : relisez chaque section.'); };
        foot.appendChild(bt);
      }).catch(e => erreurIA(m, e));
    }
  }

  function imprimerPlan(q) {
    const root = $('#print-root');
    root.innerHTML = renderPlan(q, { modalites: LIB_MODALITES, rotations: rotationsPlan(q) });
    const titre = document.title;
    document.title = `Plan_${slug(q.theme) || 'sequence'}_${slug(q.nom)}`;
    const fin = () => { document.title = titre; window.removeEventListener('afterprint', fin); };
    window.addEventListener('afterprint', fin);
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { window.print(); setTimeout(fin, 1500); });
  }

  Object.assign(ACTIONS, {
    'vue-sequence': () => { vue = 'sequence'; renderMain(); },
    'seq-nouvelle': () => { const q = sequenceVierge(null); db.sequences.push(q); db.currentSeqId = q.id; save(); renderMain(); },
    'seq-depuis-fiche': () => {
      const f = cur(); const q = sequenceVierge(f);
      q.plan = [normSeq({ plan: [{ titre: f.titre, date: f.date, objectif: lines(f.objectifsSeance).join(' ; '), modalite: f.modalite, ficheId: f.id }] }).plan[0]];
      f.sequenceId = q.id; db.sequences.push(q); db.currentSeqId = q.id; save(); renderMain();
      toast('Séquence créée : la fiche ouverte devient la séance 1.');
    },
    'seq-suppr': () => {
      const q = curSeq(); if (!q || !confirm(`Supprimer la séquence « ${q.nom || 'sans nom'} » ? Les fiches déjà créées sont conservées.`)) return;
      db.fiches.forEach(f => { if (f.sequenceId === q.id) delete f.sequenceId; });
      db.sequences = db.sequences.filter(x => x !== q); db.currentSeqId = db.sequences[0] ? db.sequences[0].id : null; save(); renderMain();
    },
    'seq-ligne': () => { const q = curSeq(); q.plan.push(normSeq({ plan: [{}] }).plan[0]); q.nbSeances = Math.max(q.nbSeances, q.plan.length); save(); renderMain(); },
    'seq-ligne-suppr': d => {
      const q = curSeq(), r = q.plan[+d.i];
      if (!confirm(`Retirer la séance ${+d.i + 1} du plan ?${ficheDeLigne(r) ? ' (sa fiche est conservée)' : ''}`)) return;
      q.plan.splice(+d.i, 1); q.nbSeances = q.plan.length || 1; save(); renderMain();
    },
    'seq-ouvrir': d => { const fi = ficheDeLigne(curSeq().plan[+d.i]); if (fi) { db.currentId = fi.id; vue = 'saisie'; section = 'entete'; save(); renderMain(); } },
    'seq-fiche-vide': d => { const q = curSeq(); ouvrirDepuisPlan(q, +d.i, squeletteFiche(q, +d.i)); },
    'seq-imprimer': () => imprimerPlan(curSeq()),
    'seq-propager': () => {
      const q = curSeq(); const fs = q.plan.map(ficheDeLigne).filter(Boolean);
      if (!confirm(`Remplacer dans les ${fs.length} fiche(s) de la séquence : groupe, thème, séquence, domaine, durée, intervenants, référents, compétences du cycle et cœur de cible ?`)) return;
      fs.forEach(f => { const h = heritage(q); delete h.sequenceId; Object.assign(f, h, { referents: clone(q.referents) }); f.updatedAt = Date.now(); });
      save(); renderMain(); toast('Cadre appliqué aux fiches de la séquence.');
    },
  });

  /* ------------------------------------------------------------------ *
   *  Paramètres
   * ------------------------------------------------------------------ */
  function modaleParametres() {
    const s = db.settings;
    const m = modale({
      titre: 'Paramètres',
      corps: `<div class="grille">
        <label class="champ c8">Adresse du relais Albert<input type="text" id="p-relay" value="${esc(s.relay)}"><small>/api/albert si l’appli est déployée sur Vercel avec le dossier api/</small></label>
        <label class="champ c4">Jeton d’accès (APP_TOKEN)<input type="password" id="p-token" value="${esc(s.token)}" autocomplete="off"></label>
        <label class="champ c8">Adresse du relais de dictée<input type="text" id="p-audio" value="${esc(s.relayAudio)}"></label>
        <div class="c12"><button class="btn petit" id="p-test">Tester la connexion</button> <span id="p-res" class="astuce"></span></div>
        <label class="champ c6">Prénoms à masquer avant envoi à Albert<textarea id="p-masques" rows="5" placeholder="un prénom par ligne">${esc(s.masques)}</textarea><small>remplacés par « ÉlèveA », « ÉlèveB »… puis rétablis dans la réponse</small></label>
        <label class="champ c6">Intervenants par défaut (nouvelles fiches)<textarea id="p-inter" rows="5">${esc(s.intervenants)}</textarea></label>
        <label class="check c12"><input type="checkbox" id="p-entieres" ${s.phasesEntieres ? 'checked' : ''}> Impression : garder chaque phase entière sur une page (décochez pour couper les lignes comme dans Word)</label>
      </div>`,
      boutons: [{ label: 'Annuler', cls: 'discret', onClick: fermerModale }, {
        label: 'Enregistrer', cls: 'plein', onClick: () => {
          s.relay = $('#p-relay').value.trim() || '/api/albert'; s.token = $('#p-token').value.trim();
          s.relayAudio = $('#p-audio').value.trim() || '/api/transcription';
          s.masques = $('#p-masques').value; s.intervenants = $('#p-inter').value; s.phasesEntieres = $('#p-entieres').checked;
          save(true); fermerModale(); renderMain(); toast('Paramètres enregistrés.');
        },
      }],
    });
    $('#p-test', m).onclick = async () => {
      const old = { relay: s.relay, token: s.token };
      s.relay = $('#p-relay').value.trim() || '/api/albert'; s.token = $('#p-token').value.trim();
      $('#p-res').textContent = 'Test en cours…';
      try { const t = await albert('Réponds {"ok": true}', { max_tokens: 20 }); $('#p-res').textContent = /ok/i.test(t) ? '✓ Albert répond.' : 'Réponse inattendue : ' + t.slice(0, 80); }
      catch (e) { $('#p-res').textContent = '✗ ' + e.message; }
      Object.assign(s, old);
    };
  }

  Dictee.configurer(() => ({ url: db.settings.relayAudio || '/api/transcription', token: db.settings.token }), msg => toast(msg));
  renderMain();
  save();
})();
