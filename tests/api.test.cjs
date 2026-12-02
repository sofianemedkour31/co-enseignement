const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');

const originalFetch = global.fetch;
const originalEnv = { ...process.env };
afterEach(() => {
  global.fetch = originalFetch;
  for (const key of ['ALBERT_API_KEY', 'APP_TOKEN', 'ALBERT_MODEL', 'ALBERT_ASR_MODEL']) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
});

function handler(name) {
  process.env.ALBERT_API_KEY = 'test-key';
  delete process.env.APP_TOKEN;
  delete process.env.ALBERT_MODEL;
  delete process.env.ALBERT_ASR_MODEL;
  const path = require.resolve(`../api/${name}.js`);
  delete require.cache[path];
  return require(path);
}
function response() {
  return { code: 200, status(code) { this.code = code; return this; }, json(data) { this.data = data; return this; } };
}
const request = body => ({ method: 'POST', headers: {}, body });
const message = { messages: [{ role: 'user', content: 'Préparer une séance' }] };
const upstream = (data, status = 200) => new Response(JSON.stringify(data), { status });

for (const name of ['albert', 'transcription']) {
  test(`${name}: méthodes, clé manquante et jeton invalide bloqués avant tout appel Albert`, async () => {
    const run = handler(name);
    global.fetch = () => { throw new Error('appel externe inattendu'); };
    let res = response();
    await run({ method: 'GET', headers: {} }, res);
    assert.equal(res.code, 405);
    delete process.env.ALBERT_API_KEY;
    res = response(); await run(request(message), res);
    assert.equal(res.code, 500);
    process.env.ALBERT_API_KEY = 'test-key'; process.env.APP_TOKEN = 'private-token';
    res = response(); await run(request(message), res);
    assert.equal(res.code, 401);
  });
}

test('chat: entrée invalide et texte trop long rejetés', async () => {
  const run = handler('albert');
  global.fetch = () => { throw new Error('appel externe inattendu'); };
  for (const body of [null, {}, { messages: [] }, { messages: [{ role: 'tool', content: 'x' }] },
    { messages: [{ role: 'user', content: 'x'.repeat(40001) }] }]) {
    const res = response(); await run(request(body), res); assert.equal(res.code, 400);
  }
});

test('chat: réponse, authentification serveur et limites de génération', async () => {
  const run = handler('albert');
  process.env.APP_TOKEN = 'private-token';
  global.fetch = async (url, opts) => {
    assert.ok(url.endsWith('/chat/completions'));
    assert.equal(opts.headers.Authorization, 'Bearer test-key');
    assert.ok(opts.signal instanceof AbortSignal);
    const body = JSON.parse(opts.body);
    assert.equal(body.max_tokens, 4000); assert.equal(body.temperature, 1);
    assert.equal(body.stream, false);
    assert.deepEqual(body.chat_template_kwargs, { enable_thinking: false });
    return upstream({ choices: [{ message: { content: 'Séance proposée' } }] });
  };
  const res = response();
  await run({ ...request({ ...message, max_tokens: 99999, temperature: 5 }), headers: { 'x-app-token': 'private-token' } }, res);
  assert.equal(res.code, 200); assert.deepEqual(res.data, { text: 'Séance proposée' });
});

test('chat: identifiant Gemma résolu dans le catalogue Albert', async () => {
  const run = handler('albert'); let calls = 0;
  global.fetch = async (url, opts) => {
    calls++;
    if (calls === 1) return upstream({ detail: 'modèle retiré' }, 404);
    if (url.endsWith('/models')) return upstream({ data: [{ id: 'google/gemma-4-31B-it', type: 'text-generation' }] });
    assert.equal(JSON.parse(opts.body).model, 'google/gemma-4-31B-it');
    return upstream({ choices: [{ message: { content: 'ok' } }] });
  };
  const res = response(); await run(request(message), res);
  assert.equal(res.code, 200); assert.equal(calls, 3);
});

test('chat: format JSON transmis et Gemma conservé malgré les autres modèles du catalogue', async () => {
  const run = handler('albert'); let calls = 0;
  global.fetch = async (url, opts) => {
    calls++;
    if (calls === 1) return upstream({ detail: 'modèle retiré' }, 404);
    if (url.endsWith('/models')) return upstream({ data: [
      { id: 'modele-raisonnement', type: 'text-generation' },
      { id: 'mistralai/Mistral-Small-3.2-24B-Instruct-2506', type: 'text-generation' },
      { id: 'google/gemma-4-31B-it', type: 'text-generation' },
    ] });
    const body = JSON.parse(opts.body);
    assert.equal(body.model, 'google/gemma-4-31B-it');
    assert.deepEqual(body.response_format, { type: 'json_object' });
    return upstream({ choices: [{ finish_reason: 'stop', message: { content: '{"seances":[]}' } }] });
  };
  const res = response(); await run(request({ ...message, response_format: { type: 'json_object' } }), res);
  assert.equal(res.code, 200); assert.equal(calls, 3);
});

test('chat: modèle explicitement configuré utilisé sans substitution silencieuse', async () => {
  const run = handler('albert');
  process.env.ALBERT_MODEL = 'gemma-4-31b-it';
  let calls = 0;
  global.fetch = async (url, opts) => {
    calls++;
    assert.ok(url.endsWith('/chat/completions'));
    assert.equal(JSON.parse(opts.body).model, 'gemma-4-31b-it');
    return upstream({ detail: 'modèle indisponible' }, 404);
  };
  const res = response(); await run(request(message), res);
  assert.equal(res.code, 502); assert.equal(calls, 1);
});

test('chat: réponses vides ou tronquées signalées avec un message exploitable', async () => {
  const run = handler('albert');
  for (const [choice, attendu] of [
    [{ message: { content: '' }, finish_reason: 'stop' }, /aucun texte/],
    [{ message: { content: null }, finish_reason: 'length' }, /limite de réponse/],
    [{ message: { content: '{"seances":[' }, finish_reason: 'length' }, /limite de réponse/],
  ]) {
    global.fetch = async () => upstream({ choices: [choice] });
    const res = response(); await run(request(message), res);
    assert.equal(res.code, 502); assert.match(res.data.error, attendu);
  }
});

test('chat: mode approfondi transmis avec une marge de génération et uniquement la réponse finale', async () => {
  const run = handler('albert');
  const logs = [], savedInfo = console.info;
  console.info = (...args) => logs.push(args);
  try {
    for (const [requested, expected] of [[3000, 11192], [999999, 12192]]) {
      global.fetch = async (url, opts) => {
        const body = JSON.parse(opts.body);
        assert.deepEqual(body.chat_template_kwargs, { enable_thinking: true });
        assert.deepEqual(body.response_format, { type: 'json_object' });
        assert.equal(body.max_tokens, expected); assert.equal(body.temperature, 1);
        assert.ok(opts.signal instanceof AbortSignal);
        return upstream({
          model: 'gemma-4-31b-it',
          choices: [{ finish_reason: 'stop', message: { content: '{"seances":[]}', reasoning_content: 'contenu intermédiaire à ne pas exposer' } }],
          usage: { completion_tokens: 300, completion_tokens_details: { reasoning_tokens: 200 } },
        });
      };
      const res = response();
      await run(request({ ...message, thinking: true, max_tokens: requested, response_format: { type: 'json_object' } }), res);
      assert.equal(res.code, 200); assert.deepEqual(res.data, { text: '{"seances":[]}' });
    }
    assert.equal(logs.length, 2);
    assert.ok(!JSON.stringify(logs).includes('contenu intermédiaire'));
    assert.ok(!JSON.stringify(logs).includes(message.messages[0].content));
  } finally { console.info = savedInfo; }
});

test('chat: le choix du mode doit être un booléen', async () => {
  const run = handler('albert');
  global.fetch = () => { throw new Error('appel externe inattendu'); };
  for (const thinking of ['true', 1, null, {}]) {
    const res = response(); await run(request({ ...message, thinking }), res);
    assert.equal(res.code, 400);
  }
});

test('chat: expiration du délai de raisonnement présentée sans erreur générique', async () => {
  const run = handler('albert');
  global.fetch = async () => { throw new DOMException('délai dépassé', 'TimeoutError'); };
  const res = response(); await run(request({ ...message, thinking: true }), res);
  assert.equal(res.code, 504); assert.match(res.data.error, /séquence plus courte/);
});

test('chat: erreurs Albert et réseau présentées à l’utilisateur', async () => {
  const run = handler('albert');
  global.fetch = async () => upstream({ detail: 'quota atteint' }, 429);
  let res = response(); await run(request(message), res);
  assert.equal(res.code, 502); assert.match(res.data.error, /quota atteint/);
  global.fetch = async () => { throw new Error('timeout'); };
  res = response(); await run(request(message), res);
  assert.equal(res.code, 502); assert.match(res.data.error, /injoignable/);
});

test('dictée: buffer vide ou trop grand rejeté', async () => {
  const run = handler('transcription');
  global.fetch = () => { throw new Error('appel externe inattendu'); };
  let res = response(); await run(request(Buffer.alloc(0)), res); assert.equal(res.code, 400);
  res = response(); await run(request(Buffer.alloc(4 * 1024 * 1024)), res); assert.equal(res.code, 413);
});

test('dictée: flux dépassant la limite rejeté sans transcrire une version tronquée', async () => {
  const run = handler('transcription');
  global.fetch = () => { throw new Error('appel externe inattendu'); };
  const req = Readable.from([Buffer.alloc(10), Buffer.alloc(4 * 1024 * 1024)]);
  req.method = 'POST'; req.headers = {};
  const res = response(); await run(req, res); assert.equal(res.code, 413);
});

test('dictée: découverte du modèle et envoi multipart WAV', async () => {
  const run = handler('transcription'); let calls = 0;
  global.fetch = async (url, opts) => {
    calls++; assert.equal(opts.headers.Authorization, 'Bearer test-key');
    assert.ok(opts.signal instanceof AbortSignal);
    if (url.endsWith('/models')) return upstream({ data: [{ id: 'asr-disponible', type: 'automatic-speech-recognition' }] });
    assert.ok(url.endsWith('/audio/transcriptions'));
    assert.equal(opts.body.get('model'), 'asr-disponible');
    assert.equal(opts.body.get('language'), 'fr');
    assert.equal(opts.body.get('file').type, 'audio/wav');
    assert.equal(opts.body.get('file').size, 44);
    return upstream({ text: 'Texte dicté' });
  };
  const res = response(); await run(request(Buffer.alloc(44)), res);
  assert.equal(res.code, 200); assert.deepEqual(res.data, { text: 'Texte dicté' }); assert.equal(calls, 2);
});

test('dictée: aucun modèle disponible signalé', async () => {
  const run = handler('transcription');
  global.fetch = async () => upstream({ data: [] });
  const res = response(); await run(request(Buffer.alloc(44)), res);
  assert.equal(res.code, 502); assert.match(res.data.error, /aucun modèle/);
});
