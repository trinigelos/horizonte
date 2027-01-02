import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/gym-model.js';
import * as T from '../js/gym-stats.js';
const set = (r, kg, s = 1) => ({ r, kg, s }), log = (date, sets, id = 'e', name = 'Remo T') => ({ id: date + id, date, day: 'Día 1', items: [{ id, name, sec: false, sets }] });
const e = { id: 'e', name: 'Remo T', reps: [10, 10], kg: true, step: 1 }, ok = kg => [set(10, kg), set(10, kg)];

test('gym semana: lunes, veces y racha', () => {
  assert.equal(T.monday('2027-01-03'), '2026-12-28'); assert.equal(T.monday('2026-12-28'), '2026-12-28');
  const ls = ['2026-12-15', '2026-12-17', '2026-12-22', '2026-12-24', '2026-12-29'].map(d => log(d, ok(20)));
  assert.equal(T.visits(ls, '2026-12-28'), 1); assert.equal(T.streak(ls, 2, '2027-01-02'), 2); // la semana en curso no corta
  assert.equal(T.streak([...ls, log('2027-01-01', ok(20))], 2, '2027-01-02'), 3); assert.equal(T.streak(ls, 2, '2027-01-05'), 0);
  assert.equal(T.visits([log('2026-12-29', [set(10, 20, 2)])], '2026-12-28'), 0); // ninguna serie hecha
  assert.equal(T.visits([log('2026-12-29', ok(20)), log('2026-12-29', ok(20), 'z')], '2026-12-28'), 1);
});
test('gym semana: músculos del plan inicial', () => {
  const by = Object.fromEntries(M.seed().days.flatMap(d => d.list).map(x => [x.name, T.muscle(x)]));
  assert.deepEqual(Object.values(by), ['Cuádriceps', 'Glúteos', 'Pecho', 'Tríceps', 'Espalda', 'Espalda', 'Isquiotibiales', 'Cuádriceps', 'Espalda', 'Bíceps', 'Hombros', 'Espalda', 'Zona media', 'Zona media', 'Zona media', 'Glúteos', 'Zona media', 'Zona media', 'Zona media']);
  assert.equal(T.muscle({ name: 'Remo T', muscle: 'Bíceps' }), 'Bíceps'); assert.equal(T.guess('Algo raro'), '');
  assert.deepEqual(T.byMuscle([log('2026-12-29', [set(10, 20), set(10, 20, 2)])], i => T.guess(i.name)), { Espalda: 1 });
});
test('gym semana: mejoras y score', () => {
  const ls = [log('2026-12-22', ok(20)), log('2026-12-29', ok(22.5))];
  assert.deepEqual(T.gains(ls, '2026-12-28').map(g => [g.type, g.from, g.to]), [['kg', 20, 22.5]]); assert.deepEqual(T.gains(ls, '2026-12-21'), []);
  assert.deepEqual(T.gains([log('2026-12-22', ok(20)), log('2026-12-29', [set(12, 20), set(10, 20)])], '2026-12-28').map(g => [g.type, g.from, g.to]), [['reps', 20, 22]]);
  assert.deepEqual(T.score(ls, '2026-12-28', 2), { total: 60, go: 25, sets: 30, better: 5 }); assert.equal(T.score(ls, '2027-01-04', 2).total, 0);
});
test('gym semana: qué peso conviene', () => {
  const a = (...l) => T.advice(e, l);
  assert.equal(a(), null); assert.equal(a(log('2026-12-22', ok(20))).do, 'hold');
  const up = a(log('2026-12-22', ok(20)), log('2026-12-29', ok(20))); assert.deepEqual([up.do, up.to], ['up', 21]);
  assert.equal(a(log('2026-12-22', ok(20)), log('2026-12-29', ok(22))).do, 'hold');
  const down = a(log('2026-12-29', [set(10, 30), set(10, 30, 2)])); assert.deepEqual([down.do, down.to], ['down', 27]);
  assert.equal(T.advice({ ...e, kgs: [21, 21] }, [log('2026-12-22', ok(20)), log('2026-12-29', ok(20))]).do, 'set');
});
test('gym semana: qué día conviene', () => {
  const ds = M.seed().days; assert.deepEqual([T.bestDay(ds, {}).name, T.bestDay(ds, {}).sum], ['Día 2', 24]);
  assert.equal(T.bestDay(ds, { Cuádriceps: 20, Glúteos: 20, Pecho: 20, Tríceps: 20, Espalda: 20, 'Zona media': 20 }).name, 'Día 2');
  assert.equal(T.bestDay(ds, Object.fromEntries(T.MUSCLES.map(m => [m, 10]))), null);
});
test('gym: un peso cambiado queda para la próxima aunque no se termine', () => {
  const s = M.fresh({ ...e, kgs: [25, 26] }, [log('2026-12-29', ok(20))]); assert.deepEqual(s.map((_, i) => M.weight(s, i)), [25, 26]);
});
