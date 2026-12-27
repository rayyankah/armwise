import test from 'node:test'; import assert from 'node:assert/strict'
import { fresh, decide, afterBreak, weeksOff, toKg, EXERCISES, DAY, best, days, nextDay, armChange } from '../public/rules.js'
import { equals } from '../public/things.js'; import { ruth, session as made } from '../public/sample.js'
const T0 = Date.UTC(2026, 0, 5), at = d => new Date(T0 + d * DAY).toISOString(), ex = EXERCISES.map(e => ({ key: e.key, name: e.name, id: e.key.toUpperCase() }))
const make = (o = {}) => fresh({ exercises: ex, unit: 'lb', now: at(0), ...o })
const session = (s, d, f = () => ({})) => ({ id: 's' + d, start: at(d), ex: Object.fromEntries(s.exercises.map(e => { const o = f(e.key) || {}; return [e.id, Array.from({ length: o.sets ?? 3 }, () => ({ type: 'normal', kg: o.kg ?? toKg(s.plan[e.key].w, s.unit), reps: o.reps ?? 10 }))] })) })
test('goes up after two good sessions and a calm week', () => { const s = make(), r = decide(s, [session(s, 1), session(s, 4)], 'calm', [], at(8)); for (const c of r.changes) assert.equal(c.to, 1.5) })
test('does not go up before the weight is a week old', () => { const s = make(), r = decide(s, [session(s, 1), session(s, 4)], 'calm', [], at(5)); for (const c of r.changes) assert.equal(c.to, 1) })
test('nine repetitions or one session are not enough', () => {
  const s = make(); for (const c of decide(s, [session(s, 1), session(s, 4, () => ({ reps: 9 }))], 'calm', [], at(8)).changes) assert.equal(c.to, 1)
  for (const c of decide(s, [session(s, 4)], 'calm', [], at(8)).changes) assert.equal(c.to, 1) })
test('an answer without training changes nothing', () => { for (const c of decide(make(), [], 'calm', [], at(9)).changes) assert.equal(c.to, 1) })
test('a worse arm lowers only what she picked, to the last calm weight', () => {
  let s = make(); s = decide(s, [session(s, 1), session(s, 4)], 'calm', [], at(8)).state; const r = decide(s, [session(s, 9)], 'worse', ['curl'], at(10))
  assert.equal(r.state.plan.curl.w, 1); assert.equal(r.state.plan.row.w, 1.5); assert.ok(r.state.open); assert.equal(r.therapist, false) })
test('if she cannot tell, everything goes lighter', () => { const s = make({ weights: { row: 5, press: 5, raise: 3, curl: 4, push: 4 } }); for (const c of decide(s, [session(s, 1)], 'worse', [], at(2)).changes) assert.ok(c.to < c.from) })
test('no weight left to take away means skip, and calm brings it back', () => { const s = make({ weights: { raise: 0 } }); const r = decide(s, [session(s, 1)], 'worse', ['raise'], at(2)); assert.equal(r.state.plan.raise.skip, true); assert.equal(decide(r.state, [], 'calm', [], at(4)).state.plan.raise.skip, false) })
test('a week of symptoms means a therapist', () => { const s = make({ weights: { curl: 5 } }), a = decide(s, [session(s, 1)], 'worse', ['curl'], at(2)); assert.equal(decide(a.state, [], 'worse', ['curl'], at(8)).therapist, false); assert.equal(decide(a.state, [], 'worse', ['curl'], at(9)).therapist, true) })
test('nothing goes up on the day the arm calms down', () => { let s = make(); const x = [session(s, 1), session(s, 4)]; s = decide(s, x, 'worse', ['curl'], at(8)).state; for (const c of decide(s, x, 'calm', [], at(9)).changes) assert.ok(c.to <= c.from) })
test('breaks', () => { const s = make({ weights: { row: 6, press: 1 } }), x = [session(s, 1)]; assert.equal(weeksOff(s, x, at(10)), 0); assert.equal(weeksOff(s, x, at(11)), 1); assert.equal(weeksOff(s, x, at(18)), 2); const r = afterBreak(s, x, at(18)); assert.equal(r.state.plan.row.w, 5); assert.equal(r.state.plan.press.w, 1); assert.equal(weeksOff(r.state, x, at(19)), 0) })
test('kilograms', () => { const s = make({ unit: 'kg' }); assert.equal(decide(s, [session(s, 1), session(s, 4)], 'calm', [], at(8)).changes[0].to, 0.5) })
test('the shelf counts only weights that the arm took well', () => { let s = make(); assert.equal(best(s), 0); s = decide(s, [session(s, 1), session(s, 4)], 'calm', [], at(8)).state; assert.equal(best(s), 1) })
test('two sets are enough in the first three weeks, also when the answer comes later', () => { const s = make(), two = () => ({ sets: 2 }), x = [session(s, 16, two), session(s, 19, two)]; for (const c of decide(s, x, 'calm', [], at(22)).changes) assert.equal(c.to, 1.5); for (const c of decide(s, [session(s, 23, two), session(s, 26, two)], 'calm', [], at(29)).changes) assert.equal(c.to, 1) })
test('the next workout is on her days and never the day after', () => {
  const s = make({ days: [1, 4] }), x = d => [session(s, d)], day = (d, n) => nextDay(s, x(d), at(n)).getDay() // T0 is a Monday
  assert.equal(day(0, 1), 4); assert.equal(day(3, 4), 1); assert.equal(day(2, 3), 1); assert.equal(+nextDay(s, x(0), at(9)), new Date(at(9)).setHours(0, 0, 0, 0)) })
test('the sum of a workout', () => {
  const sets = (w, n, reps = 10) => Array.from({ length: n }, () => ({ w, reps })); assert.deepEqual(equals(sets(5, 15), 'lb'), { id: 'kettle', name: 'a full kettle', times: 150 }); assert.equal(equals([...sets(5, 12), ...sets(4.5, 3)], 'lb').times, 120)
  assert.equal(equals(sets(2.25, 3), 'kg').id, 'kettle'); assert.equal(equals(sets(1, 10), 'lb').id, 'soup'); assert.deepEqual(equals(sets(0, 2), 'lb'), { id: null, name: null, times: 20 }) })
test('Ruth: one pound, eleven weeks, five pounds, and the next good answer adds half a pound', () => {
  const now = Date.UTC(2026, 11, 27, 9), { s, sessions } = ruth(now); assert.deepEqual(s.exercises.map(e => s.plan[e.key].w), [5, 5, 5, 5, 5]); assert.equal(s.log[0].plan.row, 1); assert.equal(Math.round(days(s.started, s.log.at(-1).at) / 7), 11)
  for (const c of decide(s, [...sessions, made(s, now)], 'calm', [], now + 1.01 * DAY).changes) assert.equal(c.to, 5.5) })
test('arm size', () => {
  const m = (l, r) => ({ left_bicep_cm: l, right_bicep_cm: r }); assert.equal(armChange(m(30, 30), m(31.5, 30), 'left')[0].check, true); assert.equal(armChange(m(30, 30), m(31.5, 31.5), 'left')[0].check, false) })
