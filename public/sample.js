// Ruth is made up. Her history comes out of the same rules that everyone else gets.
import { EXERCISES, DAY, fresh, decide, toKg, setsFor } from './rules.js'
export const THINGS = [
  { id: 'mug', name: 'A full mug', w: { lb: 1.5, kg: 0.7 } }, { id: 'pan', name: 'A small saucepan', w: { lb: 3, kg: 1.4 } }, { id: 'kettle', name: 'The kettle', w: { lb: 5, kg: 2.3 } },
  { id: 'bag', name: 'A bag of shopping', w: { lb: 9, kg: 4 } }, { id: 'child', name: 'A three-year-old', w: { lb: 31, kg: 14 }, two: true },
]
export const ex = EXERCISES.map(e => ({ key: e.key, name: e.name, id: 'made-up-' + e.key }))
export function session(s, when) {
  return { id: 'm' + when, start: new Date(when).toISOString(), made: true, ex: Object.fromEntries(s.exercises.filter(e => !s.plan[e.key].skip).map(e => [e.id, Array.from({ length: Math.max(3, setsFor(s, when)) }, () => ({ type: 'normal', kg: toKg(s.plan[e.key].w, s.unit), reps: 10 }))])) }
}
export function ruth(now) {
  const start = now - 78 * DAY, sessions = []; let s = fresh({ exercises: ex, unit: 'lb', now: start, mode: 'ruth', arm: 'left', name: 'Ruth' })
  for (let w = 0; w < 11; w++) {
    const day = start + w * 7 * DAY, worse = w === 5
    sessions.push(session(s, day + 2 * DAY), session(s, day + 5 * DAY)); if (w === 10) break
    s = decide(s, sessions, worse ? 'worse' : 'calm', worse ? ['raise', 'push'] : [], day + 7 * DAY + 6e4 * (w + 1)).state
  }
  const on = d => new Date(start + d * DAY).toISOString()
  s.things = THINGS.map(t => ({ id: t.id, name: t.id === 'child' ? 'Her grandson' : t.name, w: t.w.lb, two: !!t.two, done: t.id === 'mug' ? on(17) : t.id === 'pan' ? on(38) : null }))
  s.sizes = [[2, 29.4, 27.6, 25.1, 23.8], [30, 29.3, 27.7, 25.0, 23.9], [58, 29.5, 27.9, 25.0, 24.0]].map(([d, a, b, c, e]) => ({ date: on(d).slice(0, 10), left_bicep_cm: a, right_bicep_cm: b, left_forearm_cm: c, right_forearm_cm: e }))
  return { s, sessions }
}
