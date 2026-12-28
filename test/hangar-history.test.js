import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const html = await readFile(new URL('../ui/app.html', import.meta.url), 'utf8');
const section = html.slice(html.indexOf('// Hangar:'), html.indexOf('// The locked contract')).trimEnd();
const script = section.replace(/loadHangar\(\);$/, '({ initial: loadHangar(), refresh: loadHangar });');
const response = (apps) => ({ ok: true, json: async () => ({ apps }) });

function openHangar(fetch) {
  const status = { textContent: '' };
  const cards = {
    children: [],
    get childElementCount() { return this.children.length; },
    replaceChildren(...children) { this.children = children; }
  };
  const attributes = new Map();
  const retry = {
    hidden: true,
    addEventListener(_event, listener) { this.activate = listener; },
    setAttribute(name, value) { attributes.set(name, value); },
    getAttribute(name) { return attributes.get(name); },
    removeAttribute(name) { attributes.delete(name); }
  };
  const elements = { 'hangar-status': status, 'hangar-cards': cards, 'hangar-retry': retry };
  const { initial, refresh } = runInNewContext(script, {
    demoMode: false, fetch, window: {}, SIGNOZ_URL: 'http://example.test',
    esc: String,
    document: {
      getElementById: (id) => elements[id],
      createElement: () => ({ querySelector: () => null })
    }
  });
  return { initial, refresh, status, cards, retry };
}

test('shows loading before intentionally empty history', async () => {
  const view = openHangar(async () => response([]));
  assert.match(view.status.textContent, /Loading/);
  await view.initial;
  assert.match(view.status.textContent, /No apps built yet/);
  assert.equal(view.cards.childElementCount, 0);
  assert.equal(view.retry.hidden, true);
});

test('recovers from malformed JSON with a retry', async () => {
  const results = [
    { ok: true, json: async () => { throw new SyntaxError('invalid JSON'); } },
    response([{ id: 'sample-app' }])
  ];
  const view = openHangar(async () => results.shift());
  await view.initial;
  assert.match(view.status.textContent, /Could not load/);
  assert.equal(view.retry.hidden, false);
  await view.retry.activate();
  assert.equal(view.status.textContent, '');
  assert.match(view.cards.children[0].innerHTML, /sample-app/);
  assert.equal(view.retry.hidden, true);
});

test('retains cards during a refresh and after an HTTP error', async () => {
  const results = [
    response([{ id: 'first-app' }]),
    { ok: false, json: async () => ({ apps: [] }) },
    response([{ id: 'second-app' }])
  ];
  const view = openHangar(async () => results.shift());
  await view.initial;
  const first = view.cards.children[0];
  const refresh = view.refresh();
  assert.match(view.status.textContent, /Refreshing/);
  assert.equal(view.cards.children[0], first);
  await refresh;
  assert.match(view.status.textContent, /Showing previous apps/);
  assert.equal(view.cards.children[0], first);
  assert.equal(view.retry.hidden, false);
  await view.retry.activate();
  assert.match(view.cards.children[0].innerHTML, /second-app/);
  assert.equal(view.retry.hidden, true);
});

test('an older failed request cannot replace a newer result', async () => {
  let finish;
  const replies = [new Promise((resolve) => { finish = resolve; }), response([{ id: 'newest-app' }])];
  const view = openHangar(async () => replies.shift());
  await view.refresh();
  finish({ ok: false });
  await view.initial;
  assert.match(view.cards.children[0].innerHTML, /newest-app/);
  assert.equal(view.retry.hidden, true);
});
