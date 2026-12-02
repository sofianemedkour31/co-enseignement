/*
 * Relais Vercel vers l'API Albert (DINUM) — même contrat que les applis PPI et GEVA-Sco.
 * La clé reste côté serveur : le navigateur n'envoie que des textes pseudonymisés.
 *
 * Variables d'environnement (Vercel › Settings › Environment Variables) :
 *   ALBERT_API_KEY   (obligatoire)  clé Albert API
 *   ALBERT_MODEL     (facultatif)   par défaut « gemma-4-31b-it »
 *   ALBERT_BASE_URL  (facultatif)   par défaut https://albert.api.etalab.gouv.fr/v1
 *   APP_TOKEN        (facultatif)   si défini, l'appli doit envoyer ce jeton (Paramètres › jeton d'accès)
 *
 * Contrat : POST { messages:[{role,content}], temperature?, max_tokens?, thinking? } → { text }
 */
const BASE = (process.env.ALBERT_BASE_URL || 'https://albert.api.etalab.gouv.fr/v1').replace(/\/$/, '');
let fallbackModel = null;

async function complete(model, body, deadline) {
  return fetch(`${BASE}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.ALBERT_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, model, stream: false }),
    signal: AbortSignal.any([deadline, AbortSignal.timeout(body.chat_template_kwargs.enable_thinking ? 240000 : 55000)]),
  });
}

// Résoudre une variante d'identifiant Gemma sans changer de famille de modèle.
async function firstChatModel() {
  if (fallbackModel) return fallbackModel;
  const r = await fetch(`${BASE}/models`, { headers: { Authorization: `Bearer ${process.env.ALBERT_API_KEY}` }, signal: AbortSignal.timeout(5000) });
  if (!r.ok) return null;
  const data = await r.json();
  const models = (data.data || []).filter(x => x.type === 'text-generation');
  const m = models.find(x => /gemma[-_]4[-_]31b/i.test(x.id));
  return (fallbackModel = m ? m.id : null);
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'méthode non autorisée' });
  if (!process.env.ALBERT_API_KEY) return res.status(500).json({ error: 'ALBERT_API_KEY non configurée sur Vercel' });
  if (process.env.APP_TOKEN && req.headers['x-app-token'] !== process.env.APP_TOKEN) {
    return res.status(401).json({ error: 'jeton d’accès au relais incorrect (Paramètres)' });
  }

  const { messages, temperature = 0.3, max_tokens = 1500, response_format, thinking = false } = req.body || {};
  const valid = Array.isArray(messages) && messages.length > 0 && messages.length <= 12 &&
    messages.every(m => m && ['system', 'user', 'assistant'].includes(m.role) && typeof m.content === 'string');
  const size = valid ? messages.reduce((n, m) => n + m.content.length, 0) : 0;
  if (!valid || size > 40000 || typeof thinking !== 'boolean' || (response_format !== undefined && response_format?.type !== 'json_object')) {
    return res.status(400).json({ error: 'requête invalide' });
  }

  const outputTokens = Math.min(Math.max(Number(max_tokens) || 1500, 50), 4000);
  const body = {
    messages,
    temperature: thinking ? 1 : Math.min(Math.max(Number(temperature) || 0.3, 0), 1),
    // Le budget couvre le raisonnement et la réponse finale ; garder une marge pour celle-ci.
    max_tokens: thinking ? outputTokens + 8192 : outputTokens,
    chat_template_kwargs: { enable_thinking: thinking },
    ...(response_format ? { response_format: { type: 'json_object' } } : {}),
  };

  try {
    const deadline = AbortSignal.timeout(thinking ? 270000 : 115000);
    const configuredModel = process.env.ALBERT_MODEL?.trim();
    let r = await complete(configuredModel || 'gemma-4-31b-it', body, deadline);
    if (!configuredModel && (r.status === 404 || r.status === 422)) {
      const alt = await firstChatModel();
      if (alt) r = await complete(alt, body, deadline);
    }
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = (data.detail && (typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail))) || data.error || `HTTP ${r.status}`;
      return res.status(502).json({ error: `Albert : ${msg}` });
    }
    const choice = data.choices && data.choices[0];
    if (choice?.finish_reason === 'length') {
      return res.status(502).json({ error: 'Albert a atteint la limite de réponse. Réduisez le nombre de séances ou demandez un plan plus concis.' });
    }
    const text = choice?.message?.content;
    if (typeof text !== 'string' || !text.trim()) {
      return res.status(502).json({ error: 'Albert n’a renvoyé aucun texte. Réessayez ou choisissez un modèle Instruct dans ALBERT_MODEL sur Vercel.' });
    }
    if (thinking) console.info('albert_completion', {
      model: data.model || configuredModel || 'gemma-4-31b-it',
      thinking: true,
      completionTokens: data.usage?.completion_tokens ?? null,
      reasoningTokens: data.usage?.completion_tokens_details?.reasoning_tokens ?? null,
    });
    return res.status(200).json({ text });
  } catch (e) {
    if (e.name === 'TimeoutError' || e.name === 'AbortError') {
      return res.status(504).json({ error: 'La génération a dépassé le délai autorisé. Réessayez avec une séquence plus courte.' });
    }
    return res.status(502).json({ error: 'Albert injoignable : ' + e.message });
  }
};
