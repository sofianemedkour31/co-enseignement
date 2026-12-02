const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const context = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(root, 'fiche-render.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(root, 'exemple.js'), 'utf8'), context);

test('fiche d’exemple et plan : rendu, ressources locales et échappement HTML', () => {
  const { render, renderPlan, md } = context.FicheRender;
  const html = render(context.FICHE_EXEMPLE);
  assert.match(html, /saut-page/); assert.match(html, /Observation/);
  assert.ok(html.length > 2000);
  for (const [, file] of html.matchAll(/src="([^"]+)"/g)) assert.ok(fs.existsSync(path.join(root, file)), file);
  assert.equal(md('<img onerror="alert(1)"> **gras**'), '&lt;img onerror=&quot;alert(1)&quot;&gt; <b>gras</b>');
  const plan = renderPlan({ theme: '<script>danger</script>', plan: [] });
  assert.ok(!plan.includes('<script>')); assert.ok(plan.includes('&lt;script&gt;'));
});

test('page et styles : toutes les ressources référencées sont présentes', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  for (const [, file] of html.matchAll(/(?:src|href)="([^"]+)"/g)) assert.ok(fs.existsSync(path.join(root, file)), file);
  const css = fs.readFileSync(path.join(root, 'fiche.css'), 'utf8');
  for (const [, file] of css.matchAll(/url\(['"]?([^)'"\s]+)['"]?\)/g)) assert.ok(fs.existsSync(path.join(root, file)), file);
});
