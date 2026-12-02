/* =====================================================================
   dictee.js — dictée vocale dans les zones de texte (transcription Albert)
   Enregistrement micro → conversion WAV 16 kHz mono → /api/transcription
   → texte inséré à l'endroit du curseur. L'audio n'est pas conservé.
   ===================================================================== */
(function (root) {
  'use strict';
  const DUREE_MAX = 120; // secondes (limite de taille d'une requête Vercel)
  let rec = null;        // enregistrement en cours
  let cfg = () => ({ url: '/api/transcription', token: '' });
  let notifier = msg => console.warn(msg);
  let mode = 'relais';      // 'relais' (micro + /api/transcription), 'integre' (dictée Claude), 'aucun'
  let api = null;           // dictée intégrée de l'artifact
  let cible = null;         // zone de texte qui reçoit la dictée intégrée
  function etatBouton(b, ecoute) {
    if (!b || !document.contains(b)) return;
    b.classList.toggle('rec', ecoute); b.textContent = ecoute ? '■ stop' : '🎤';
  }
  function brancherIntegre(d) {
    api = d;
    d.onFinal(({ text }) => { if (cible && text && text.trim()) inserer(document.querySelector(cible.sel) || cible.ta, text.trim()); });
    d.onState(({ state }) => {
      const ecoute = state === 'listening';
      if (cible) etatBouton(cible.btn, ecoute);
      if (!ecoute) cible = null;
    });
  }
  function cliqueIntegre(b, ta) {
    if (cible && cible.btn === b) { api.stop().catch(() => {}); return; }
    if (cible) { etatBouton(cible.btn, false); api.stop().catch(() => {}); }
    cible = { btn: b, ta, sel: selecteur(ta) };
    api.start().catch(e => {
      etatBouton(b, false); cible = null;
      notifier(e && e.code === 'not_granted' ? 'Dictée refusée : vous pouvez continuer au clavier.' : 'Dictée indisponible pour le moment.');
    });
  }

  function selecteur(ta) {
    return 'textarea' + Object.entries(ta.dataset).filter(([k]) => k !== 'nodictee')
      .map(([k, v]) => `[data-${k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}="${String(v).replace(/"/g, '\\"')}"]`).join('') + (ta.id ? `#${ta.id}` : '');
  }

  async function demarrer(btn, ta) {
    if (rec) await arreter();
    if (!navigator.mediaDevices || !window.MediaRecorder) return notifier('Dictée indisponible sur ce navigateur (connexion https nécessaire).');
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (e) { return notifier('Micro refusé ou introuvable : autorisez le micro pour ce site.'); }
    const mr = new MediaRecorder(stream);
    const r = { btn, sel: selecteur(ta), ta, mr, stream, chunks: [], t0: Date.now() };
    mr.ondataavailable = e => { if (e.data.size) r.chunks.push(e.data); };
    mr.start(250);
    rec = r;
    btn.classList.add('rec');
    const tick = () => {
      const s = Math.round((Date.now() - r.t0) / 1000);
      btn.textContent = `■ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      if (s >= DUREE_MAX) arreter();
    };
    tick(); r.timer = setInterval(tick, 500);
  }

  async function arreter() {
    const r = rec; if (!r) return;
    rec = null;
    clearInterval(r.timer);
    await new Promise(res => { r.mr.onstop = res; r.mr.stop(); });
    r.stream.getTracks().forEach(t => t.stop());
    const btn = document.contains(r.btn) ? r.btn : null;
    if (btn) { btn.classList.remove('rec'); btn.classList.add('occupe'); btn.textContent = '…'; btn.disabled = true; }
    try {
      const wav = await versWav(new Blob(r.chunks, { type: r.mr.mimeType || 'audio/webm' }));
      const c = cfg();
      const headers = { 'Content-Type': 'application/octet-stream', 'X-Audio-Type': 'audio/wav' };
      if (c.token) headers['X-App-Token'] = c.token;
      const resp = await fetch(c.url, { method: 'POST', headers, body: wav });
      const j = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(j.error || `erreur ${resp.status}`);
      const texte = (j.text || '').trim();
      if (!texte) throw new Error('aucune parole reconnue');
      const ta = document.querySelector(r.sel) || r.ta;
      inserer(ta, texte);
    } catch (e) {
      notifier('Dictée : ' + e.message);
    } finally {
      const b = document.contains(r.btn) ? r.btn : null;
      if (b) { b.classList.remove('occupe'); b.disabled = false; b.textContent = '🎤'; }
    }
  }

  function inserer(ta, texte) {
    const v = ta.value;
    const a = typeof ta.selectionStart === 'number' && document.activeElement === ta ? ta.selectionStart : v.length;
    const b = typeof ta.selectionEnd === 'number' && document.activeElement === ta ? ta.selectionEnd : v.length;
    const avant = v.slice(0, a), apres = v.slice(b);
    const sep = !avant || /[\s\n]$/.test(avant) ? '' : ' ';
    ta.value = avant + sep + texte + apres;
    const pos = (avant + sep + texte).length;
    ta.focus(); ta.setSelectionRange(pos, pos);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }

  async function versWav(blob) {
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = new AC();
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    ctx.close && ctx.close();
    const rate = 16000;
    const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(buf.duration * rate)), rate);
    const src = off.createBufferSource(); src.buffer = buf; src.connect(off.destination); src.start();
    const rendu = await off.startRendering();
    return encoderWav(rendu.getChannelData(0), rate);
  }

  function encoderWav(s, rate) {
    const out = new DataView(new ArrayBuffer(44 + s.length * 2));
    const ecrire = (o, t) => { for (let i = 0; i < t.length; i++) out.setUint8(o + i, t.charCodeAt(i)); };
    ecrire(0, 'RIFF'); out.setUint32(4, 36 + s.length * 2, true); ecrire(8, 'WAVE'); ecrire(12, 'fmt ');
    out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
    out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true);
    ecrire(36, 'data'); out.setUint32(40, s.length * 2, true);
    for (let i = 0; i < s.length; i++) { const x = Math.max(-1, Math.min(1, s[i])); out.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true); }
    return new Blob([out.buffer], { type: 'audio/wav' });
  }

  // Ajoute un bouton 🎤 à chaque zone de texte du conteneur
  function equiper(conteneur) {
    if (mode === 'aucun') return;
    conteneur.querySelectorAll('textarea').forEach(ta => {
      if (ta.dataset.nodictee !== undefined || (ta.parentNode && ta.parentNode.classList.contains('dictee'))) return;
      const w = document.createElement('div'); w.className = 'dictee';
      ta.parentNode.insertBefore(w, ta); w.appendChild(ta);
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'micro'; b.title = 'Dicter (cliquer pour arrêter)'; b.textContent = '🎤';
      if (rec && rec.sel === selecteur(ta)) { rec.btn = b; b.classList.add('rec'); }
      if (cible && cible.sel === selecteur(ta)) { cible.btn = b; etatBouton(b, true); }
      b.addEventListener('click', e => {
        e.preventDefault(); e.stopPropagation();
        if (mode === 'integre') return cliqueIntegre(b, ta);
        if (rec && rec.btn === b) arreter(); else demarrer(b, ta);
      });
      w.appendChild(b);
    });
  }

  root.Dictee = {
    equiper,
    configurer(getCfg, notif, m, apiIntegree) {
      if (getCfg) cfg = getCfg;
      if (notif) notifier = notif;
      if (m) mode = m;
      if (apiIntegree) brancherIntegre(apiIntegree);
    },
    _versWav: versWav,
  };
})(typeof self !== 'undefined' ? self : this);
