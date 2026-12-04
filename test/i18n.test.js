import test from 'node:test';
import assert from 'node:assert/strict';
import { collectKeys } from './i18n-keys.js';
import { ZH } from '../src/i18n-zh.js';
import { t, setLang, getLang } from '../src/i18n.js';

// words that read the same in both languages
const SAME = new Set(['Esc', 'English', 'II']);

test('i18n: every sentence the player can see has a Chinese translation', () => {
  const missing = [...collectKeys()].filter((k) => !SAME.has(k) && !Object.hasOwn(ZH, k));
  assert.deepEqual(missing, [], `${missing.length} missing:\n${missing.join('\n')}`);
});

test('i18n: placeholders survive translation; unknown text falls back to English; the choice switches back', () => {
  for (const [en, zh] of Object.entries(ZH)) {
    const a = (en.match(/\{\w+\}/g) ?? []).sort().join(), b = (zh.match(/\{\w+\}/g) ?? []).sort().join();
    assert.equal(a, b, `placeholders differ: ${en}`);
  }
  setLang('zh');
  assert.equal(getLang(), 'zh');
  assert.equal(t('A candle goes out. {n} left.', { n: 2 }), '一根蜡烛熄灭了。还剩 2 根。');
  assert.equal(t('Inspect {name}', { name: 'Gramophone' }), '调查留声机', 'known values are translated too');
  assert.equal(t('Something nobody wrote'), 'Something nobody wrote');
  setLang('en');
  assert.equal(t('A candle goes out. {n} left.', { n: 2 }), 'A candle goes out. 2 left.');
});
