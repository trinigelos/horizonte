import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/gym-model.js';
const ws = s => s.map((_, i) => M.weight(s, i));
const e = { id: 'e', name: 'X', reps: [12, 12, 10, 10], kg: true, step: 2.5 };

test('gym: las series siguen a la primera y se ajustan con más y menos', () => {
  const s = M.fresh(e, []); assert.deepEqual(ws(s), [null, null, null, null]);
  M.setWeight(s, 0, 20); assert.deepEqual(ws(s), [20, 20, 20, 20]);
  M.bump(s, 1, 2.5); M.bump(s, 3, -5); assert.deepEqual(ws(s), [20, 22.5, 22.5, 17.5]);
  M.setWeight(s, 0, 30); assert.deepEqual(ws(s), [30, 32.5, 32.5, 27.5]);
  M.mark(s, 0); M.mark(s, 1); M.setWeight(s, 0, 10); assert.deepEqual(ws(s), [10, 32.5, 32.5, 27.5]); // lo hecho no se mueve
  M.setWeight(s, 2, 40); assert.deepEqual(ws(s), [10, 32.5, 40, 35]);
});
test('gym: marcar hecha, no hecha y volver', () => {
  const s = M.fresh(e, []); M.setWeight(s, 0, 20); M.bump(s, 1, 5);
  M.mark(s, 1); assert.equal(s[1].s, M.DONE); M.mark(s, 1); assert.equal(s[1].s, M.SKIP); M.mark(s, 1); assert.equal(s[1].s, M.PENDING);
  assert.deepEqual(ws(s), [20, 25, 25, 25]); M.setWeight(s, 0, 10); assert.deepEqual(ws(s), [10, 15, 15, 15]);
  const z = M.fresh(e, []); M.mark(z, 0); assert.equal(M.setText(z[0]), '12');
});
test('gym: guarda y la próxima vez arranca con esos pesos', () => {
  const day = { name: 'Día 1', list: [e] }, s = M.fresh(e, []); M.setWeight(s, 0, 20); M.bump(s, 1, 2.5); M.mark(s, 0); M.mark(s, 1); M.mark(s, 2); M.mark(s, 2);
  const l = M.close({ date: '2027-01-01', ex: { e: s } }, day);
  assert.equal(l.items[0].sets.map(M.setText).join(' · '), '12×20 · 12×22,5 · — · —');
  assert.deepEqual(ws(M.fresh(e, [l])), [20, 22.5, 22.5, 22.5]); assert.equal(M.close({ date: 'x', ex: {} }, day), null);
  assert.equal(M.fit(M.fresh(e, []), { ...e, reps: [8, 8] }).length, 2); assert.equal(M.fit(M.fresh(e, []), { ...e, reps: [8, 8, 8, 8, 8] }).length, 5);
});
test('gym: tiempo de pausa', () => {
  for (const [s, n] of [['75', 75], ['3', 180], ['1:30', 90], ['1,30', 90], ['1.3', 90], ['90', 90], ['0:45', 45], ['', 0], ['a', 0], ['0', 0]]) assert.equal(M.parseTime(s), n, s);
  assert.equal(M.clock(90), '1:30'); assert.equal(M.clock(5), '0:05');
});
test('gym: plan inicial y números', () => {
  const p = M.seed(); assert.deepEqual(p.days.map(d => [d.name, d.list.length]), [['Día 1', 6], ['Día 2', 6], ['Zona media', 7]]);
  assert.equal(M.target(p.days[0].list[4]), '4 × 12/10'); assert.equal(M.target(p.days[2].list[6]), '3 × 20 s por lado');
  assert.equal(new Set(p.days.flatMap(d => d.list.map(x => x.id))).size, 19);
  assert.equal(M.parseKg('22,5'), 22.5); assert.equal(M.parseKg(''), null); assert.equal(M.parseKg('a'), undefined); assert.equal(M.fmt(22.5), '22,5');
});
test('gym: todo va en la parte privada, nunca en la compartida', async () => {
  const { part, normalize } = await import('../js/lib.js'), d = normalize({}), cs = ['gymdays', 'gymex', 'gymcur', 'gymlog'];
  cs.forEach(c => d[c].push({ id: c, updated: 1 }));
  cs.forEach(c => { assert.equal(part(d, 'priv')[c].length, 1); assert.equal(part(d, 'casa')[c].length, 0); });
});
