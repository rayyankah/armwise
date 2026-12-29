import test from 'node:test'; import assert from 'node:assert/strict'
import { canLift, fresh, decide, afterBreak, weeksOff, toKg, EXERCISES, DAY, best, days, nextDay, armChange, LEGS, opened, lighten, rebuild, capped, readLimit } from '../public/rules.js'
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

/* The gentle start, the legs, "Too heavy" and the rebuild */
const legs = LEGS.map(e => ({ key: e.key, name: e.name, id: e.key.toUpperCase() })), some = (s, d, keys, kg) => ({ id: 's' + d, start: at(d), ex: Object.fromEntries(keys.map(k => [k.toUpperCase(), Array.from({ length: 3 }, () => ({ type: 'normal', kg: s.plan[k] ? kg ?? toKg(s.plan[k].w, s.unit) : null, reps: 10 }))])) })
test('a beginner gets three exercises, then six, then nine', () => {
  const s = make({ legs, slow: true }), k = l => opened(s, l).map(e => e.key); assert.deepEqual(k([]), ['row', 'press', 'squat']); const a = some(s, 1, k([])); assert.deepEqual(k([a]).slice(3), ['raise', 'curl', 'step']); assert.equal(k([a, some(s, 4, k([a]))]).length, 9); assert.equal(opened({ ...s, slow: false }, []).length, 9)
  assert.equal(opened(s, [some(s, 1, ['squat'])]).length, 3) }) // legs alone don't count as a workout for the arm
test('an exercise that came later goes up later', () => {
  const s = make({ legs, slow: true }), l = [some(s, 1, ['row', 'press', 'squat']), some(s, 4, ['row', 'press', 'squat', 'raise', 'curl', 'step'])], c = Object.fromEntries(decide(s, l, 'calm', [], at(8)).changes.map(x => [x.key, x.to])); assert.deepEqual(c, { row: 1.5, press: 1.5, raise: 1, curl: 1, push: 1 })
  const m = [...l, some(s, 7, ['row', 'press', 'raise', 'curl', 'push'])], d = n => Object.fromEntries(decide(s, m, 'calm', [], at(n)).changes.map(x => [x.key, x.to])); assert.equal(d(8).raise, 1); assert.equal(d(11).raise, 1.5); assert.equal(d(11).push, 1) })
test('a worse arm does not touch an exercise she has not done yet', () => { const s = make({ legs, slow: true }), r = decide(s, [some(s, 1, ['row', 'press', 'squat'])], 'worse', [], at(2)); assert.equal(r.state.plan.row.w, .5); assert.equal(r.state.plan.push.w, 1) })
test('too heavy: the next workout starts with the lighter weight, and only two full ones raise it', () => {
  let s = make({ weights: { curl: 3 } }); s = lighten(s, { curl: 2.5, legs: 1 }, at(1.1)); assert.equal(s.plan.curl.w, 2.5); assert.equal(s.plan.row.w, 1); const x = [session(s, 1)]; assert.equal(decide(s, x, 'calm', [], at(2)).state.plan.curl.w, 2.5)
  assert.equal(decide(s, [...x, session(s, 4), session(s, 7)], 'calm', [], at(9)).state.plan.curl.w, 3); assert.equal(lighten(s, { curl: 9 }, at(2)).plan.curl.w, 2.5) })
test('a new phone finds the plan in Hevy and decides the same as the old one', () => {
  let s = make({ legs }), l = []; for (let w = 0; w < 5; w++) { for (const d of [1, 4]) { const x = session(s, w * 7 + d); l.push(x) } const bad = w === 3, r = decide(s, l, bad ? 'worse' : 'calm', bad ? ['curl'] : [], at(w * 7 + 8)); l.at(-1).note = { answer: bad ? 'worse' : 'calm', suspects: bad ? ['curl'] : [] }; s = r.state }
  const now = Object.fromEntries(s.exercises.map(e => [e.key, s.plan[e.key].w])), n = rebuild(fresh({ exercises: ex, legs, unit: 'lb', now: at(37), weights: now }), l); assert.equal(n.checks.length, 5); assert.deepEqual(n.checks[3].suspects, ['curl']); assert.equal(n.open, null); assert.equal(n.slow, false); assert.equal(best(n), best(s)); assert.equal(n.started, l[0].start)
  const next = [...l, session(s, 38), session(s, 41)], up = v => decide(v, next, 'calm', [], at(46)).changes.map(c => c.to); assert.deepEqual(up(n), up(s)) })

test('what she can lift comes from her own workouts', () => {
  const s = make({}), at0 = Date.parse(s.started), set = (w, calm, since = s.started) => ({ ...s, plan: Object.fromEntries(s.exercises.map(e => [e.key, { w, calm, since, skip: false }])) })
  assert.equal(canLift(set(1, null), 1, at0).how, 'next') // nothing is known before the first answer
  const x = set(5, 4.5); assert.equal(canLift(x, 4.5, at0).how, 'yes'); assert.equal(canLift(x, 5, at0).how, 'next'); assert.equal(canLift(x, 9, at0).how, 'both'); assert.equal(canLift(x, 9.5, at0).how, 'later')
  assert.equal(Math.round(days(at0, canLift(x, 15.5, at0).at)), 21 * 7 + 2) // half a pound a week, and a day for the answer
  assert.equal(canLift({ ...x, open: s.started }, 1, at0), null); assert.equal(canLift({ ...x, stopped: s.started }, 1, at0), null) // no answer while the arm is worse
  assert.ok(canLift(set(5, 4.5, new Date(at0 - 90 * DAY).toISOString()), 20, at0).at > at0) // never a date in the past
})
test('an exercise she cannot do stays out, and the others go on', () => {
  const s = { ...make({ legs: LEGS.map(e => ({ key: e.key, name: e.name, id: 'L' + e.key })) }), off: ['raise', 'lunge'] }, l = [1, 4].map(d => session(s, d))
  assert.ok(!opened(s, []).some(e => ['raise', 'lunge'].includes(e.key))); assert.equal(opened(s, []).length, 7)
  const r = decide(s, l, 'calm', [], Date.parse(s.started) + 8 * DAY); assert.ok(!r.changes.some(c => c.key === 'raise')); assert.equal(r.state.plan.raise.w, 1); assert.equal(r.state.plan.row.w, 1.5)
  const w = decide(s, l, 'worse', [], Date.parse(s.started) + 8 * DAY); assert.equal(w.state.plan.raise.w, 1); assert.equal(w.state.plan.row.w, .5)
})

test("nothing goes above the therapist's limit, and a lower limit takes heavier weights down", () => {
  let s = capped(make({ weights: { row: 6, curl: 3 } }), 4, at(0)); assert.equal(s.plan.row.w, 4); assert.equal(s.plan.curl.w, 3)
  for (let w = 0; w < 6; w++) s = decide(s, [session(s, w * 7 + 1), session(s, w * 7 + 4)], 'calm', [], at(w * 7 + 8)).state
  for (const e of s.exercises) assert.ok(s.plan[e.key].w <= 4); assert.equal(s.plan.curl.w, 4); assert.equal(canLift(s, 4, at(50)).how, 'yes'); assert.equal(canLift(s, 6, at(50)).how, 'both'); assert.equal(canLift(s, 9, at(50)).how, 'limit') })
test('a limit is read from a link and never rounded up', () => {
  assert.equal(readLimit('5lb', 'lb'), 5); assert.equal(readLimit('2.5kg', 'lb'), 5.5); assert.equal(readLimit('5lb', 'kg'), 2.25); assert.equal(readLimit({ w: 4, unit: 'lb' }, 'lb'), 4); for (const v of ['none', '61lb', '-1lb', null, undefined, 'lb', { w: NaN, unit: 'lb' }]) assert.equal(readLimit(v, 'lb'), null) })
test('two workouts on one day count once, and one with a future date does not count', () => {
  const s = make(), x = session(s, 4); for (const l of [[x, { ...x, id: 'b' }], [x, session(s, 4.1)], [session(s, 20), session(s, 24)]]) for (const c of decide(s, l, 'calm', [], at(8)).changes) assert.equal(c.to, 1)
  const b = make({ legs, slow: true }), y = some(b, 1, ['row', 'press', 'squat']); assert.equal(opened(b, [y, { ...y, id: 'b' }]).length, 6) })
