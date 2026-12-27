import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.window ??= {};
const { weave, isTextBox } = await import('../js/voice.js');
test('lo dictado se suma a lo escrito', () => {
  assert.equal(weave('', 'comprar pan.', '', true), 'Comprar pan');
  assert.equal(weave('Leche,', 'pan y  huevos', '', true), 'Leche, pan y huevos');
  assert.equal(weave('Hoy fue lindo.', 'mañana también.', '', false), 'Hoy fue lindo. Mañana también.');
  assert.equal(weave('llamar', 'a Laura', 'mañana', true), 'llamar a Laura mañana');
  assert.equal(weave('igual', ' ', '', true), 'igual'); assert.equal(isTextBox(null), false);
});
