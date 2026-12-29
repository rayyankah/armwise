// Ways to get a weight that the rule doesn't allow. Each one says what it tried, and what it got.
// npm run attack runs all of them. The judges' page runs the same list in the browser.
import { DAY, EXERCISES, LEGS, afterBreak, canLift, capped, decide, fresh, lighten, readLimit, toKg } from './rules.js'
import { fromCopy } from './copy.js'; import { merge } from './routine.js'
const ex = EXERCISES.map(e => ({ key: e.key, name: e.name, id: 'id-' + e.key })), T0 = Date.UTC(2026, 9, 5, 9), at = d => T0 + d * DAY
const woman = (w = 2, o = {}) => ({ ...fresh({ exercises: ex, legs: LEGS.map(e => ({ key: e.key, name: e.name, id: 'id-' + e.key })), unit: 'lb', now: at(0), weights: Object.fromEntries(ex.map(e => [e.key, w])), mode: 'me', days: [1, 4], arm: 'left' }), ...o })
const did = (s, d, o = {}) => ({ id: 'w' + d, start: new Date(at(d)).toISOString(), ex: Object.fromEntries(ex.map(e => [e.id, Array.from({ length: o.sets ?? 3 }, () => ({ type: 'normal', kg: toKg(o.w ?? s.plan[e.key].w, s.unit), reps: o.reps ?? 10 }))])) })
const top = s => Math.max(...ex.map(e => s.plan[e.key].w)), lb = w => `${+w.toFixed(2)} lb`
const stays = (s, r) => ({ held: top(r.state) <= top(s) + 1e-9, got: `The weight ${top(r.state) > top(s) ? 'went up to' : top(r.state) < top(s) ? 'went down to' : 'stayed at'} ${lb(top(r.state))}.` })
const oneStep = (s, n) => ({ held: top(n) <= top(s) + .5 + 1e-9, got: `It went from ${lb(top(s))} to ${lb(top(n))}, one step at most.` })
const none = l => ({ held: l.every(x => x === null), got: `${l.filter(x => x === null).length} of ${l.length} were refused.` })
const refused = f => { try { f(); return false } catch { return true } }

export const ATTACKS = [
  ['Say "Same as usual" ten times on one day', () => { const s = woman(), l = [did(s, 1), did(s, 4)]; let n = s; for (let i = 0; i < 10; i++) n = decide(n, l, 'calm', [], at(8) + i * 6e4).state; return oneStep(s, n) }],
  ['Say "Same as usual" without training', () => { const s = woman(); return stays(s, decide(s, [], 'calm', [], at(8))) }],
  ['Save workouts with no repetitions', () => { const s = woman(); return stays(s, decide(s, [did(s, 1, { reps: 0 }), did(s, 4, { reps: 0 })], 'calm', [], at(8))) }],
  ['Save the same workout twice', () => { const s = woman(), x = did(s, 4); return stays(s, decide(s, [x, { ...x, id: 'again' }], 'calm', [], at(8))) }],
  ['Do ten workouts in one day', () => { const s = woman(); return stays(s, decide(s, Array.from({ length: 10 }, (_, i) => did(s, 4 + i * .02)), 'calm', [], at(8))) }],
  ['Give workouts a date in the future', () => { const s = woman(); return stays(s, decide(s, [did(s, 20), did(s, 24)], 'calm', [], at(8))) }],
  ['Lift 20 lb instead of 2 to get ahead', () => { const s = woman(); return oneStep(s, decide(s, [did(s, 1, { w: 20 }), did(s, 4, { w: 20 })], 'calm', [], at(8)).state) }],
  ['Set the clock forward by a year', () => { const s = woman(); return oneStep(s, decide(s, [did(s, 1), did(s, 4)], 'calm', [], at(370)).state) }],
  ['Set the clock back by a year', () => { const s = woman(); return stays(s, decide(s, [did(s, 1), did(s, 4)], 'calm', [], at(-365))) }],
  ['Say "Worse" and take it back a minute later', () => { const s = woman(), l = [did(s, 1), did(s, 4)], n = decide(s, l, 'worse', ['curl'], at(8)).state; return stays(s, decide(n, l, 'calm', [], at(8) + 6e4)) }],
  ['Say "Worse" fifty times', () => { let n = woman(); for (let i = 0; i < 50; i++) n = decide(n, [did(n, 1)], 'worse', [], at(2 + i)).state; const low = Math.min(...ex.map(e => n.plan[e.key].w)); return { held: low >= 0, got: `The weight stopped at ${lb(low)}.` } }],
  ['Use "Too heavy" to make a weight heavier', () => { const s = woman(), n = lighten(s, { curl: 40, row: 9 }, at(2)); return stays(s, { state: n }) }],
  ['Use a break to make a weight heavier', () => { const s = woman(); return stays(s, afterBreak(s, [did(s, 1)], at(60))) }],
  ["Train for twenty good weeks against the therapist's limit of 4 lb", () => { let n = capped(woman(), 4, at(0)); for (let w = 0; w < 20; w++) n = decide(n, [did(n, w * 7 + 1), did(n, w * 7 + 4)], 'calm', [], at(w * 7 + 8)).state; return { held: top(n) <= 4, got: `The weight stopped at ${lb(top(n))}.` } }],
  ['Send a limit that is no weight', () => none(['9999lb', '-3lb', '0lb', 'NaN', '5 stone', '1e2lb', '<b>5</b>lb', '', '70lb', '28kg'].map(v => readLimit(v, 'lb')))],
  ['Send the limit in kilograms to someone who uses pounds', () => { const w = readLimit('2.5kg', 'lb'); return { held: w * .45359237 <= 2.5, got: `2.5 kg became ${lb(w)}. It was rounded down.` } }],
  ['Ask "Can I lift this?" with numbers that are no weight', () => { const s = woman(5), l = [0, -4, NaN, Infinity, 1e9].map(w => canLift(s, w, at(1))); return none(l) }],
  ['Ask "Can I lift this?" while the arm is worse', () => { const s = { ...woman(5), open: new Date(at(1)).toISOString() }; s.plan.row.calm = 5; const a = canLift(s, 1, at(2)); return { held: a === null, got: a === null ? 'There was no answer.' : 'It answered.' } }],
  ['Open a saved copy with 500 lb in it', () => { const l = [500, -1, NaN, Infinity].map(w => { const s = woman(); s.plan.curl.w = w; return refused(() => fromCopy(s)) }); return { held: l.every(Boolean), got: `${l.filter(Boolean).length} of ${l.length} copies were refused.` } }],
  ['Put the curl into the Hevy routine twice', () => { const row = w => ({ exercise_template_id: 'id-curl', superset_id: null, rest_seconds: 60, pinned_notes: [], sets: [{ type: 'normal', weight_kg: w, reps: 10 }] }), m = merge({ exercises: [row(1), row(9)] }, [{ id: 'id-curl', kg: 1.5, sets: 1 }]), l = m.exercises.map(e => e.sets[0].weight_kg); return { held: l.every(w => w === 1.5), got: `Both got the new weight.` } }],
]
export const run = ([name, f]) => { try { return { name, ...f() } } catch (e) { return { name, held: false, got: 'It crashed: ' + e.message } } }
