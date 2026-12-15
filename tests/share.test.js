import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shareLink } from '../js/share.js';

const data = { title: 'Matrix', url: 'https://exemplo.com/#/filme/603' };
const failWith = (name) => async () => { throw Object.assign(new Error(name), { name }); };

function fakeClipboard() {
  const copied = [];
  return { copied, writeText: async (text) => { copied.push(text); } };
}

test('shareLink usa o compartilhamento do aparelho quando existe', async () => {
  const clipboard = fakeClipboard();
  let received;
  const result = await shareLink(data, { share: async (value) => { received = value; }, clipboard });
  assert.equal(result, 'shared');
  assert.deepEqual(received, data);
  assert.deepEqual(clipboard.copied, []);
});

test('shareLink não copia nada se a pessoa cancelar', async () => {
  const clipboard = fakeClipboard();
  assert.equal(await shareLink(data, { share: failWith('AbortError'), clipboard }), 'cancelled');
  assert.deepEqual(clipboard.copied, []);
});

test('shareLink copia o link sem compartilhamento ou quando ele falha', async () => {
  for (const share of [undefined, failWith('NotAllowedError')]) {
    const clipboard = fakeClipboard();
    assert.equal(await shareLink(data, { share, clipboard }), 'copied');
    assert.deepEqual(clipboard.copied, [data.url]);
  }
});

test('shareLink avisa quando não consegue nem copiar', async () => {
  assert.equal(await shareLink(data, {}), 'failed');
  assert.equal(await shareLink(data, { clipboard: { writeText: failWith('NotAllowedError') } }), 'failed');
});
