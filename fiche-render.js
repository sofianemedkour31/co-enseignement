/* =====================================================================
   fiche-render.js — génère le HTML de la fiche au format du modèle.
   Utilisé pour l'aperçu, l'impression/PDF et la prévisualisation des
   propositions Albert. Aucune dépendance.
   ===================================================================== */
(function (root) {
  'use strict';

  const ICON = {
    org: 'assets/organisation.png',
    chrono: 'assets/chrono.png',
    ens: 'assets/enseignant.png',
    q: 'assets/question.png',
    fille: 'assets/eleve-fille.png',
    garcon: 'assets/eleve-garcon.png',
    mat: 'assets/materiel.png',
    comp: 'assets/compensation.png',
    cible: 'assets/coeur-de-cible.png',
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  // **gras** autorisé partout
  function md(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
  function lines(v) {
    if (Array.isArray(v)) return v.map(x => String(x).trim()).filter(Boolean);
    return String(v || '').split('\n').map(x => x.trim()).filter(Boolean);
  }
  function dateCourte(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? `${m[3]}/${m[2]}` : '';
  }
  function dateLongue(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
  }
  function tirets(arr) {
    const a = lines(arr);
    return a.length ? `<ul class="tirets">${a.map(x => `<li>${md(x)}</li>`).join('')}</ul>` : '';
  }
  function img(src, cls, alt) { return `<img class="${cls}" src="${src}" alt="${alt || ''}">`; }

  function titreSeance(f) {
    const dc = dateCourte(f.date);
    const num = (f.numero || '').toString().trim();
    let s = 'Séance' + (num ? ` N°${num}` : '');
    if (dc) s += ` (${dc})`;
    if ((f.titre || '').trim()) s += ` – ${f.titre.trim()}`;
    return s;
  }

  function blocEnseignant(b) {
    const t = (b.texte || '').replace(/\s+$/, '');
    if (!t) return '';
    if (b.type === 'action') return `<p class="para">${img(ICON.ens, 'ico ico-ens', 'Enseignant')}${md(t)}</p>`;
    if (b.type === 'question') return `<p class="para">${img(ICON.q, 'ico ico-q', 'Question')}${md(t)}</p>`;
    return `<p class="para">${md(t)}</p>`;
  }

  function cellOrganisation(p) {
    let h = '';
    if ((p.organisation || '').trim()) h += `${img(ICON.org, 'ico ico-org', 'Organisation')}<span class="org-texte">${md(p.organisation.trim())}</span>`;
    if ((p.duree || '').trim()) h += `${h ? '<br>' : ''}${img(ICON.chrono, 'ico ico-chrono', 'Durée')}${md(p.duree.trim())}`;
    return h;
  }

  function phaseRows(p) {
    const ens = (p.enseignant || []).map(blocEnseignant).join('');
    const el = lines(p.eleve);
    const mat = lines(p.materiel);
    const comp = lines(p.compensation);
    return `<tbody class="phase">
      <tr class="bande"><td colspan="5">${md(p.titre || '')}</td></tr>
      <tr>
        <td>${cellOrganisation(p)}</td>
        <td>${ens}</td>
        <td>${el.length ? `<span class="ico-eleves">${img(ICON.fille, '', 'Élève')}${img(ICON.garcon, '', 'Élève')}</span>${el.map(x => `<p class="para">${md(x)}</p>`).join('')}` : ''}</td>
        <td class="materiel">${mat.length ? img(ICON.mat, 'ico-mat', 'Matériel') + tirets(mat) : ''}</td>
        <td class="compensation">${comp.length ? img(ICON.comp, 'ico-comp', 'Compensation') + comp.map(x => `<p>${md(x.startsWith('-') ? x : '-' + x)}</p>`).join('') : ''}</td>
      </tr></tbody>`;
  }

  function render(f, opts) {
    f = f || {}; opts = opts || {};
    const refs = (f.referents || []).filter(r => (r || '').trim());
    const groupes = (f.objectifsGroupes || []).filter(g => (g.texte || '').trim() || (g.groupe || '').trim());
    const afficherCible = f.afficherCible !== false;
    const seance = [f.numero, f.total].map(x => (x || '').toString().trim());
    const seanceTxt = seance[0] && seance[1] ? `${seance[0]}/${seance[1]}` : (seance[0] || '');

    const sousBloc = (titre, contenu) => contenu ? `<p class="bloc-titre">${titre}</p>${contenu}` : '';
    const criteres = lines(f.criteresReussite).map(x => `<p>${md(x)}</p>`).join('');

    return `
<div class="fiche${opts.phasesEntieres === false ? '' : ' phases-entieres'}">
  <div class="page1">
  <table class="tete">
    <colgroup><col style="width:20.25%"><col style="width:52.45%"><col style="width:27.3%"></colgroup>
    <tr>
      <td class="bc">Groupe : ${md(f.groupe || '')}</td>
      <td class="bf titre"><div>${md(f.theme || '')}</div><div>${md(titreSeance(f))}</div></td>
      <td class="bc">Date : ${f.dateDansCase ? esc(dateLongue(f.date)) : ''}</td>
    </tr>
  </table>
  <table class="infos">
    <tr>
      <td><b>Domaine :</b> ${md(f.domaine || '')}</td>
      <td><b>Séquence :</b> ${md(f.sequence || '')}</td>
      <td><b>Séance :</b> ${esc(seanceTxt)}</td>
      <td><b>Durée :</b> ${md(f.duree || '')}</td>
    </tr>
  </table>
  <table class="corps">
    <tr><td><p class="bloc-titre">Référents théoriques :</p>
      <div class="referents">${refs.map(r => `<div class="referent">${md(r.trim())}</div>`).join('')}</div></td></tr>
    <tr><td class="cycle"><p class="bloc-titre">Compétences du cycle travaillées :</p>${tirets(f.competencesCycle)}</td></tr>
    <tr><td class="objectif-cell ${afficherCible ? 'cible-reserve' : 'sans-cible'}">
      <div class="col-texte">
        <p class="bloc-titre coeur"><b>Objectif d’apprentissage « cœur de cible » :</b> ${md(f.coeurCible || '')}</p>
        ${sousBloc('Compétences spécifiques :', tirets(f.competencesSpecifiques))}
        ${sousBloc('Compétences périphériques :', tirets(f.competencesPeripheriques))}
        ${sousBloc('Objectifs de la séance :', tirets(f.objectifsSeance))}
        ${sousBloc('Critères de réussite :', criteres)}
      </div>
      ${afficherCible ? img(ICON.cible, 'cible', 'Modèle cœur de cible – Hervé Benoit') : ''}
    </td></tr>
    <tr><td><p class="bloc-titre">Objectifs spécifiques :</p>
      ${groupes.map(g => `<p>${md([g.groupe, g.texte].filter(x => (x || '').trim()).join(' : '))}</p>`).join('')}</td></tr>
  </table>
  </div>

  <table class="deroule saut-page">
    <colgroup><col style="width:10.2%"><col style="width:29.85%"><col style="width:23.5%"><col style="width:18.45%"><col style="width:18%"></colgroup>
    <tbody><tr>
      <th>Organisation - durée&nbsp;:</th>
      <th>Tâches de l’enseignant – questions métacognitives&nbsp;:</th>
      <th>Tâche de l’élève – attendus&nbsp;:</th>
      <th>Matériel&nbsp;:</th>
      <th>Compensation – étayage&nbsp;:</th>
    </tr></tbody>
    ${(f.phases || []).map(phaseRows).join('')}
  </table>
  <table class="obs">
    <tr class="bande"><td>Observation</td><td>Notes</td></tr>
    <tr><td class="zone">${md(f.observation || '')}</td><td class="zone">${md(f.notes || '')}</td></tr>
  </table>
</div>`;
  }

  // Plan de séquence imprimable (même charte que la fiche)
  function renderPlan(q, opts) {
    q = q || {}; opts = opts || {};
    const lib = opts.modalites || {};
    const plan = q.plan || [];
    const rots = opts.rotations || [];
    const nb = plan.length;
    return `
<div class="fiche plan">
  <table class="tete">
    <colgroup><col style="width:20.25%"><col style="width:52.45%"><col style="width:27.3%"></colgroup>
    <tr>
      <td class="bc">Groupe : ${md(q.groupe || '')}</td>
      <td class="bf titre"><div>${md(q.theme || '')}</div><div>Plan de séquence${q.nom ? ' – ' + md(q.nom) : ''}</div></td>
      <td class="bc">Domaine : ${md(q.domaine || '')}</td>
    </tr>
  </table>
  <table class="infos">
    <tr>
      <td style="width:50%"><b>Intervenants :</b> ${md(lines(q.intervenants).join(', '))}</td>
      <td><b>Séances :</b> ${nb}${q.duree ? ' × ' + md(q.duree) : ''}</td>
    </tr>
  </table>
  <table class="corps">
    <tr><td><p class="bloc-titre coeur" style="font-weight:400"><b>Objectif d’apprentissage « cœur de cible » :</b> <span class="gothic">${md(q.coeurCible || '')}</span></p></td></tr>
    ${lines(q.competencesCycle).length ? `<tr><td class="cycle"><p class="bloc-titre">Compétences du cycle travaillées :</p>${tirets(q.competencesCycle)}</td></tr>` : ''}
  </table>
  <table class="deroule plan-table">
    <colgroup><col style="width:4.5%"><col style="width:7.5%"><col style="width:20%"><col style="width:24%"><col style="width:14%"><col style="width:30%"></colgroup>
    <tbody><tr><th>N°</th><th>Date</th><th>Séance</th><th>Objectif de la séance</th><th>Co-enseignement</th><th>Ce qui évolue – activités</th></tr></tbody>
    <tbody>${plan.map((r, i) => `<tr>
      <td style="text-align:center">${i + 1}</td>
      <td>${esc(dateCourte(r.date))}</td>
      <td>${md(r.titre || '')}</td>
      <td class="para">${md(r.objectif || '')}</td>
      <td>${md(lib[r.modalite] || '')}</td>
      <td class="para">${md([r.evolution, r.activites].filter(x => (x || '').trim()).join('\n'))}${rots[i] ? `<div class="rot">${rots[i].map(esc).join('<br>')}</div>` : ''}</td>
    </tr>`).join('')}</tbody>
  </table>
</div>`;
  }

  root.FicheRender = { render, renderPlan, titreSeance, dateCourte, lines, esc, md };
})(typeof self !== 'undefined' ? self : this);
