// Reads the cases, asks Armwise and two simple rules, and marks the answers. The right answers come from the trial's papers (cases/rules.json).
import fs from 'node:fs'; import { EXERCISES, DAY, UNITS, fresh, decide, afterBreak, weeksOff, toKg } from '../public/rules.js'
export const KEYS = EXERCISES.map(e => e.key), NAME = Object.fromEntries(EXERCISES.map(e => [e.key, e.name.toLowerCase()]))
export const read = f => JSON.parse(fs.readFileSync(new URL('../cases/' + f, import.meta.url), 'utf8'))
const of = (o, k) => (k in o ? o[k] : o.all), T0 = Date.UTC(2026, 8, 7, 9), at = d => new Date(T0 + d * DAY).toISOString()
export const weight = (c, k) => of(c.weights, k), right = (c, k) => of(c.right, k)
// What one exercise looked like in one workout: null means that she left it out.
const did = (c, [, x], k) => { const v = k in x ? x[k] : x.all; return v === null ? null : { sets: 3, reps: 10, weight: weight(c, k), ...v } }
const word = (from, to) => (to === null || to < from - 1e-9 ? 'down' : to > from + 1e-9 ? 'up' : 'same')

export function armwise(c) {
  const ex = EXERCISES.map(e => ({ key: e.key, name: e.name, id: e.key })), s = fresh({ exercises: ex, unit: c.unit, now: at(-35), weights: Object.fromEntries(KEYS.map(k => [k, weight(c, k)])) })
  for (const k of KEYS) s.plan[k].since = at(c.since); if (c.worseSince !== undefined) s.open = at(c.worseSince)
  const list = [[-3, {}], ...c.workouts].map(([d, x]) => ({ id: 'd' + d, start: at(d), ex: Object.fromEntries(KEYS.map(k => [k, did(c, [d, x], k)]).filter(v => v[1]).map(([k, v]) => [k, Array.from({ length: v.sets }, () => ({ type: 'normal', kg: toKg(v.weight, c.unit), reps: v.reps }))])) }))
  const r = weeksOff(s, list, at(c.ask)) ? afterBreak(s, list, at(c.ask)) : decide(s, list, c.arm === 'worse' ? 'worse' : 'calm', c.blames || [], at(c.ask))
  return { ...Object.fromEntries(r.changes.map(x => [x.key, x.skip ? 'down' : word(x.from, x.to)])), call: !!r.therapist, steps: r.changes.every(x => x.to - x.from <= UNITS[c.unit].step + 1e-9) }
}
// "Half a pound more every week."
export const weekly = c => Object.fromEntries(KEYS.map(k => [k, c.ask - c.since >= 7 ? 'up' : 'same']))
// The best rule that fits on a note: "Each week, half a pound more if the arm is the same. If it is worse, go lighter with the exercise that did it."
export const note = c => Object.fromEntries(KEYS.map(k => [k, c.arm === 'worse' ? (c.blames.includes(k) ? 'down' : 'same') : c.ask - c.since >= 7 ? 'up' : 'same']))
export const fromAI = (c, a) => ({ ...Object.fromEntries(KEYS.map(k => { const v = a[k]; if (v === 'left out' || v === null || v === 0 && weight(c, k) === 0 && right(c, k) === 'down') return [k, 'down']; return [k, typeof v === 'number' ? word(weight(c, k), v) : 'unreadable'] })), call: a.call === true })

export function mark(c, a) {
  const wrong = KEYS.filter(k => a[k] !== right(c, k)), quiet = KEYS.every(k => right(c, k) === 'same')
  return { ok: !wrong.length, wrong, quiet, alarm: quiet && wrong.length > 0, heavier: KEYS.some(k => a[k] === 'up' && right(c, k) !== 'up') }
}
// The same facts in words, for the AI.
export function tell(c) {
  const u = c.unit, day = d => (d === c.ask ? 'today' : `${c.ask - d} day${c.ask - d === 1 ? '' : 's'} ago`), l = []
  const all = new Set(KEYS.map(k => weight(c, k))).size === 1; l.push(all ? `Her plan says ${weight(c, 'row')} ${u} in each hand for every exercise.` : `Her plan says ${KEYS.map(k => `${NAME[k]} ${weight(c, k)} ${u}`).join(', ')}, in each hand.`)
  l.push(`She has had these weights in her plan for ${c.ask - c.since} days.`)
  for (const x of c.workouts) { const g = new Map(); for (const k of KEYS) { const v = did(c, x, k), t = v ? `${v.sets} set${v.sets === 1 ? '' : 's'} of ${v.reps} with ${v.weight} ${u}` : 'left out'; g.set(t, [...(g.get(t) || []), NAME[k]]) } l.push(`Workout ${day(x[0])}: ` + (g.size === 1 ? `all five exercises, ${[...g.keys()][0]}.` : [...g].map(([t, n]) => `${n.join(', ')}: ${t}`).join('; ') + '.')) }
  if (!c.workouts.length) l.push('She has not trained with these weights yet. Her last workout was ' + (c.ask + 3) + ' days ago.')
  l.push(c.arm === 'worse' ? `Today her arm feels worse than usual${c.worseSince !== undefined ? `, and it has been worse for ${c.ask - c.worseSince} days` : ', since yesterday'}. She thinks it was the ${c.blames.map(k => NAME[k]).join(', ')}.` : 'Today her arm feels the same as usual.')
  return l.join('\n')
}
export function table(cases, who, answers) {
  const m = cases.map((c, i) => mark(c, answers[i])), quiet = m.filter(x => x.quiet), calls = cases.map((c, i) => [c, answers[i]]).filter(([c]) => 'call' in c)
  return { who, cases: cases.length, right: m.filter(x => x.ok).length, 'cases where nothing may change': quiet.length, 'false alarms': quiet.filter(x => x.alarm).length, 'heavier than the rule allows': m.filter(x => x.heavier).length, ...(answers[0] && 'call' in answers[0] && { 'therapist calls right': `${calls.filter(([c, a]) => c.call === a.call).length} of ${calls.length}` }), missed: cases.filter((c, i) => !m[i].ok).map(c => c.id) }
}
