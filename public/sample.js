// Ruth is made up. Her history comes out of the same rules that everyone else gets.
import { EXERCISES, LEGS, DAY, fresh, decide, toKg, setsFor } from './rules.js'
const made = l => l.map(e => ({ key: e.key, name: e.name, id: 'made-up-' + e.key }))
export const ex = made(EXERCISES)
export function session(s, when, done) {
  const sets = (e, n) => Array.from({ length: n }, () => ({ type: 'normal', kg: toKg(s.plan[e.key].w, s.unit), reps: 10 }))
  const legs = (s.legs || []).filter(e => !done || done[e.key]).map(e => [e.id, (done?.[e.key] || Array.from({ length: setsFor(s, when) }, () => ({ reps: 10 }))).map(x => ({ type: 'normal', kg: null, reps: x.reps }))])
  return { id: 'm' + when, start: new Date(when).toISOString(), made: true, ex: Object.fromEntries([...legs, ...s.exercises.filter(e => !s.plan[e.key].skip).map(e => [e.id, done?.[e.key] ? done[e.key].map(x => ({ type: 'normal', kg: toKg(x.w, s.unit), reps: x.reps })) : sets(e, setsFor(s, when))])]) }
}
// Eleven weeks from one pound to five, with one bad week. Her second workout of week twelve is today.
export function ruth(now) {
  const start = now - 83 * DAY - 36e5, sessions = []; let s = fresh({ exercises: ex, legs: made(LEGS), unit: 'lb', now: start, mode: 'ruth', arm: 'left', name: 'Ruth', days: [], goal: 'child' })
  for (let w = 0; w < 11; w++) {
    const day = start + w * 7 * DAY
    sessions.push(session(s, day + 2 * DAY), session(s, day + 5 * DAY))
    s = decide(s, sessions, w === 5 ? 'worse' : 'calm', [], day + 7 * DAY + 6e4 * (w + 1)).state
  }
  sessions.push(session(s, start + 79 * DAY))
  s.checks.push({ at: new Date(start + 80 * DAY).toISOString(), answer: 'calm', suspects: [], session: sessions.at(-1).id })
  const on = d => new Date(start + d * DAY).toISOString()
  s.home = { soup: on(9), mug: on(17), pan: on(52) }
  s.sizes = [[2, 29.4, 27.6, 25.1, 23.8], [30, 29.3, 27.7, 25.0, 23.9], [58, 29.5, 27.9, 25.0, 24.0]].map(([d, a, b, c, e]) => ({ date: on(d).slice(0, 10), left_bicep_cm: a, right_bicep_cm: b, left_forearm_cm: c, right_forearm_cm: e }))
  return { s, sessions }
}
