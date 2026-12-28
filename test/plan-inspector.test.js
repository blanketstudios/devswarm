import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const html = await readFile(new URL('../ui/app.html', import.meta.url), 'utf8');
const escape = html.match(/^const esc = .*$/m)[0];
const start = html.indexOf('async function showPlan(');
const end = html.indexOf("document.addEventListener('click', (ev) => {", start);
const inspector = html.slice(start, end);

async function render(api) {
  const body = { innerHTML: '' };
  const elements = {
    'plan-panel': { classList: { add() {} } },
    'plan-body': body,
    'plan-title': {}
  };
  await runInNewContext([escape, inspector, "showPlan('test-plan')"].join('\n'), {
    fetch: async () => ({ json: async () => ({ api }) }),
    document: { getElementById: (id) => elements[id] }
  });
  return body.innerHTML;
}

test('shows the planner description with method and path as text', async () => {
  const body = await render([{
    method: 'GET', path: '/plants', description: 'List <Plant> & garden records.', purpose: 'Old wording.'
  }]);
  assert.match(body, /<b>GET<\/b> \/plants <span class="dim">List &lt;Plant&gt; &amp; garden records\.<\/span>/);
  assert.doesNotMatch(body, /Old wording\.|<Plant>/);
});

test('keeps rows without a description and displays legacy purpose text', async () => {
  const body = await render([
    { method: 'GET', path: '/health' },
    { method: 'POST', path: '/plants', purpose: "Save a gardener's entry." }
  ]);
  assert.match(body, /<b>GET<\/b> \/health<\/li>/);
  assert.match(body, /<b>POST<\/b> \/plants <span class="dim">Save a gardener&#39;s entry\.<\/span>/);
});
