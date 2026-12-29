// A saved copy is a file, so anything could be in it. Only known exercises, possible weights, real dates and short names are taken over.
import { EXERCISES, LEGS, UNITS, readLimit } from './rules.js'
export const MOST = { lb: 60, kg: 27 }
export const good = x => !!x && x.v === 2 && !!UNITS[x.unit] && Array.isArray(x.exercises) && x.exercises.length > 0 && x.exercises.every(e => typeof x.plan?.[e?.key]?.w === 'number') && Array.isArray(x.checks) && Array.isArray(x.log)
const isDate = d => typeof d === 'string' && !isNaN(Date.parse(d)), refuse = () => { throw Error('This file is not a copy from Armwise.') }
export function fromCopy(x) {
  if (!good(x) || x.mode === 'ruth') refuse()
  const known = (l, all) => l.map(e => { const k = all.find(k => k.key === e?.key); if (!k || !/^[\w-]{1,60}$/.test(e.id)) refuse(); return { key: k.key, name: k.name, id: e.id } })
  const exercises = known(x.exercises, EXERCISES), legs = known(Array.isArray(x.legs) ? x.legs : [], LEGS), step = UNITS[x.unit].step, limit = readLimit(x.limit, x.unit)
  const possible = w => typeof w === 'number' && Number.isFinite(w) && w >= 0 && w <= MOST[x.unit]
  const plan = Object.fromEntries(exercises.map(e => { const p = x.plan[e.key]; if (!possible(p.w) || !isDate(p.since) || (p.calm !== null && !possible(p.calm))) refuse(); return [e.key, { w: p.w, since: p.since, calm: p.calm === null ? null : Math.min(p.calm, p.w), skip: !!p.skip }] }))
  if (!isDate(x.started) || (x.open && !isDate(x.open)) || !x.log.length || x.log.some(l => !isDate(l?.at) || !l.plan || Object.values(l.plan).some(w => w !== null && !possible(w)))) refuse()
  const checks = x.checks.filter(c => isDate(c?.at) && ['calm', 'worse'].includes(c.answer)).map(c => ({ at: c.at, answer: c.answer, suspects: (Array.isArray(c.suspects) ? c.suspects : []).filter(k => plan[k]), session: typeof c.session === 'string' ? c.session.slice(0, 60) : null }))
  const own = x.own && +x.own.w > 0 && +x.own.w <= 200 ? { id: 'own', name: String(x.own.name).slice(0, 40), w: +x.own.w, two: !!x.own.two } : null
  const home = Object.fromEntries(Object.entries(x.home || {}).filter(([k, v]) => /^\w{1,12}$/.test(k) && isDate(v)))
  const off = (Array.isArray(x.off) ? x.off : []).filter(k => [...EXERCISES, ...LEGS].some(e => e.key === k))
  const kept = (Array.isArray(x.kept) ? x.kept : []).filter(k => isDate(k?.start) && isDate(k.end) && Object.entries(k.ex || {}).every(([id, l]) => /^[\w-]{1,60}$/.test(id) && Array.isArray(l) && l.every(x => +x.kg >= 0 && +x.reps > 0))).map(k => ({ id: 'k' + Date.parse(k.start), start: k.start, end: k.end, ex: k.ex }))
  return { ...x, exercises, legs, plan, step, checks, own, home, kept, limit, off: exercises.every(e => off.includes(e.key)) ? [] : off, saved: null, note: x.note === true, arm: ['left', 'right', 'both'].includes(x.arm) ? x.arm : 'both', days: (Array.isArray(x.days) ? x.days : []).filter(d => Number.isInteger(d) && d >= 0 && d < 7), goal: /^\w{1,12}$/.test(x.goal) ? x.goal : null, last: null, undo: null }
}
