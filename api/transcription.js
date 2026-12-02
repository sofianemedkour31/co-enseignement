/*
 * Relais de dictée vocale : reçoit un enregistrement WAV et le fait transcrire par Albert
 * (POST /v1/audio/transcriptions, modèle de type « automatic-speech-recognition »).
 * L'audio n'est ni journalisé ni conservé.
 *
 * Variables d'environnement : ALBERT_API_KEY (obligatoire), APP_TOKEN (facultatif),
 * ALBERT_ASR_MODEL (facultatif : sinon le premier modèle de transcription du catalogue),
 * ALBERT_BASE_URL (facultatif).
 */
const BASE = (process.env.ALBERT_BASE_URL || 'https://albert.api.etalab.gouv.fr/v1').replace(/\/$/, '');
const MAX_AUDIO = 4 * 1024 * 1024; // limite d'une requête vers une fonction Vercel (≈ 2 min à 16 kHz)
let modeleCache = null;

async function modeleTranscription() {
  if (process.env.ALBERT_ASR_MODEL) return process.env.ALBERT_ASR_MODEL;
  if (modeleCache) return modeleCache;
  const r = await fetch(`${BASE}/models`, { headers: { Authorization: `Bearer ${process.env.ALBERT_API_KEY}` }, signal: AbortSignal.timeout(5000) });
  if (!r.ok) return null;
  const data = await r.json();
  const m = (data.data || []).find(x => x.type === 'automatic-speech-recognition');
  return (modeleCache = m ? m.id : null);
}

async function lireCorps(req) {
  if (Buffer.isBuffer(req.body)) return req.body;
  const morceaux = []; let taille = 0;
  for await (const c of req) {
    taille += c.length;
    if (taille >= MAX_AUDIO) {
      const error = new Error('enregistrement trop long (2 minutes maximum)');
      error.status = 413;
      throw error;
    }
    morceaux.push(c);
  }
  return Buffer.concat(morceaux);
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'méthode non autorisée' });
  if (!process.env.ALBERT_API_KEY) return res.status(500).json({ error: 'ALBERT_API_KEY non configurée sur Vercel' });
  if (process.env.APP_TOKEN && req.headers['x-app-token'] !== process.env.APP_TOKEN) {
    return res.status(401).json({ error: 'jeton d’accès au relais incorrect (Paramètres)' });
  }
  try {
    const audio = await lireCorps(req);
    if (!audio.length) return res.status(400).json({ error: 'enregistrement vide' });
    if (audio.length >= MAX_AUDIO) return res.status(413).json({ error: 'enregistrement trop long (2 minutes maximum)' });

    const modele = await modeleTranscription();
    if (!modele) return res.status(502).json({ error: 'aucun modèle de transcription disponible sur votre compte Albert' });

    const form = new FormData();
    form.append('file', new Blob([audio], { type: 'audio/wav' }), 'dictee.wav');
    form.append('model', modele);
    form.append('language', 'fr');
    const r = await fetch(`${BASE}/audio/transcriptions`, { method: 'POST', headers: { Authorization: `Bearer ${process.env.ALBERT_API_KEY}` }, body: form, signal: AbortSignal.timeout(110000) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = (data.detail && (typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail))) || data.error || `HTTP ${r.status}`;
      return res.status(502).json({ error: `Albert : ${msg}` });
    }
    return res.status(200).json({ text: data.text || '' });
  } catch (e) {
    if (e.status === 413) return res.status(413).json({ error: e.message });
    return res.status(502).json({ error: 'Albert injoignable : ' + e.message });
  }
};
