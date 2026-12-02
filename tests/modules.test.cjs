const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
function moduleBrowser(name, extra = {}) {
  const context = vm.createContext(extra);
  context.window = context;
  vm.runInContext(source(name), context);
  return context;
}

test('programmes : catalogue complet, niveaux et textes utilisables', () => {
  const { PROGRAMMES: p } = moduleBrowser('programmes.js');
  assert.deepEqual(Object.keys(p.arbre).sort(), ['Français', 'Mathématiques']);
  let count = 0;
  for (const [discipline, niveaux] of Object.entries(p.arbre)) {
    assert.ok(p.sources[discipline]);
    assert.deepEqual(Object.keys(niveaux).sort(), ['CE1', 'CE2', 'CM1', 'CM2', 'CP']);
    for (const [niveau, domaines] of Object.entries(niveaux)) {
      assert.equal(p.cycles[niveau], niveau.startsWith('CM') ? 3 : 2);
      for (const themes of Object.values(domaines)) for (const objectifs of Object.values(themes)) {
        assert.ok(Array.isArray(objectifs));
        for (const texte of objectifs) { assert.equal(typeof texte, 'string'); assert.ok(texte.trim()); count++; }
      }
    }
  }
  assert.equal(count, 821);
});

test('trames : six configurations rendues avec les rôles et les rotations choisis', () => {
  const { Trames: t } = moduleBrowser('trames.js');
  const { FicheRender: renderer } = moduleBrowser('fiche-render.js');
  assert.equal(Object.keys(t.CONFIGS).length, 6);
  for (const [code, config] of Object.entries(t.CONFIGS)) {
    assert.ok(config.nom && config.def && config.usage && config.vigilance);
    const phases = t.construire(code, { E1: 'adulte A', E2: 'adulte B', rotations: ['Rotation de test'], nbRot: 3, dureeRot: 10 });
    assert.ok(phases.length >= 3);
    const text = JSON.stringify(phases);
    assert.ok(text.includes('adulte A') || text.includes('Adulte A'));
    assert.ok(text.includes('adulte B') || text.includes('Adulte B'));
    const html = renderer.render({ phases });
    assert.match(html, /Consolidation|consolidation/);
    if (code === 'ateliers') { assert.match(text, /Rotation de test/); assert.match(text, /3 × 10 min/); }
  }
  const first = t.construire('tandem');
  first[0].enseignant[0].texte = 'modifié';
  assert.notEqual(t.construire('tandem')[0].enseignant[0].texte, 'modifié');
});

test('plateforme : sur le site web, conserver Albert et l’impression du navigateur', async () => {
  const context = moduleBrowser('plateforme.js', { setInterval, clearInterval });
  const p = await context.Plateforme.pret;
  assert.equal(p.artifact, false);
  assert.equal(p.sample, null); assert.equal(p.db, null);
  assert.equal(p.nomIA(), 'Albert'); assert.equal(p.modeImpression(), 'navigateur');
});

test('plateforme : détecter les capacités fournies par un environnement intégré', async () => {
  const services = { sample: async () => ({ text: 'ok' }), dictation: {}, downloads: {}, db: {}, user: { id: async () => 'test-user' }, desktop: { window: { print() {} } } };
  const context = moduleBrowser('plateforme.js', { claude: { use: async name => services[name] }, setInterval, clearInterval });
  const p = await context.Plateforme.pret;
  assert.equal(p.artifact, true); assert.equal(p.uid, 'test-user');
  assert.equal(p.nomIA(), 'Claude'); assert.equal(p.modeImpression(), 'bureau');
});
