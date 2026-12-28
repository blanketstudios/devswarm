import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeViewport } from '../src/viewport.js';

const viewport = '<meta name="viewport" content="width=device-width, initial-scale=1">';

test('inserts the viewport inside an attributed head without changing its tag', () => {
  const head = `<!doctype html><html><HEAD data-note="A > B" lang='en'>`;
  const rest = '<title>Example</title></HEAD><body><p>Page</p></body></html>';
  assert.equal(normalizeViewport(head + rest), head + '\n' + viewport + rest);
});

test('keeps a valid viewport with other layout directives and removes duplicates', () => {
  const meta = `<META CONTENT='WIDTH=device-width, initial-scale=1.0, viewport-fit=cover' NAME=Viewport>`;
  const head = '<head><meta charset="utf-8">';
  assert.equal(normalizeViewport(head + meta + viewport + '</head>'), head + meta + '</head>');
  assert.equal(normalizeViewport(head + meta + '</head>'), head + meta + '</head>');
});

test('replaces an invalid viewport and leaves unrelated metadata intact', () => {
  const other = '<meta name="description" content="Example viewport settings">';
  const bad = `<meta content='width=480' name="VIEWPORT">`;
  assert.equal(normalizeViewport('<head>' + other + bad + '</head>'), '<head>' + other + viewport + '</head>');
});

test('leaves headless fragments alone and ignores markup in comments and raw text', () => {
  const fragment = '<main>Example</main>';
  assert.equal(normalizeViewport(fragment), fragment);
  const untouched = `<!-- <head>${viewport}</head> --><script type="application/json">"${viewport}"</script>`;
  assert.equal(normalizeViewport(untouched + '<head></head>'), untouched + '<head>\n' + viewport + '</head>');
});
