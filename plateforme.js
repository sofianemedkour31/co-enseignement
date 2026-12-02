/* =====================================================================
   plateforme.js — détecte où tourne l'appli et ce qu'elle peut utiliser.
   - Artifact Claude (et application installée) : Claude pour la rédaction,
     dictée intégrée, enregistrement dans le compte (db), téléchargements,
     impression de l'application de bureau.
   - Site Vercel / navigateur : relais Albert, localStorage, window.print.
   ===================================================================== */
(function (root) {
  'use strict';
  const P = {
    artifact: !!(root.claude && typeof root.claude.use === 'function'),
    sample: null, dictation: null, downloads: null, db: null, uid: null, desktop: null,
  };
  const use = nom => Promise.resolve().then(() => root.claude.use(nom)).catch(() => null);
  const present = () => !!(root.claude && typeof root.claude.use === 'function');
  // window.claude peut être injecté un peu après le chargement : on l'attend jusqu'à 2 s
  const attendre = () => new Promise(res => {
    if (present()) return res(true);
    const t0 = Date.now();
    const iv = setInterval(() => { if (present() || Date.now() - t0 > 2000) { clearInterval(iv); res(present()); } }, 100);
  });
  P.pret = (async () => {
    P.artifact = await attendre();
    if (!P.artifact) return P;
    const noms = ['sample', 'dictation', 'downloads', 'db', 'user', 'desktop'];
    const [sample, dictation, downloads, db, user, desktop] = await Promise.all(noms.map(use));
    Object.assign(P, { sample, dictation, downloads, db, desktop });
    if (db && user) { try { P.uid = await user.id(); } catch (e) { P.uid = null; } }
    return P;
  })();
  P.nomIA = () => (P.sample ? 'Claude' : 'Albert');
  // Impression : application installée (desktop.window.print), navigateur (window.print),
  // ou fichier HTML prêt à imprimer dans le panneau d'artifact (impression bloquée).
  P.modeImpression = () => (P.desktop && P.desktop.window && P.desktop.window.print ? 'bureau' : P.artifact ? 'fichier' : 'navigateur');
  root.Plateforme = P;
})(typeof self !== 'undefined' ? self : this);
