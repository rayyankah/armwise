// Runs 5,000 simulated half years through the rules and counts every broken promise. The same seeds give the same numbers.
// The work is split into five parts that run at the same time.
import fs from 'node:fs'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { canLift, capped, fresh, decide, lighten, opened, LEGS, afterBreak, weeksOff, clean, toKg, setsFor, days, EXERCISES, UNITS, DAY } from '../public/rules.js'
const PARTS = 5; let seed = 20261226 + (workerData?.part || 0) * 7919; const R = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647 }
const ex = EXERCISES.map(e => ({ key: e.key, name: e.name, id: e.key })), N = 5000 / PARTS, broken = { 'changed an exercise that she took out': 0, 'said yes to a weight that no calm arm had lifted': 0, 'said yes while the arm was worse': 0, 'went up without two good sessions': 0, 'went up on a weight younger than a week': 0, 'went up by more than one step': 0, 'went up after a worse answer': 0, 'went up on the day the arm calmed down': 0, 'stayed as heavy although it was blamed': 0, 'got heavier after a break': 0, 'below zero': 0, 'more than three new exercises in a workout': 0, 'heavier after "too heavy"': 0, "went above the therapist's limit": 0, "said yes above the therapist's limit": 0, 'counted two workouts on one day as two': 0 }
const legs = LEGS.map(e => ({ key: e.key, name: e.name, id: e.key })); let heavy = 0, answers = 0, taken = 0, limits = 0, twins = 0
let decisions = 0, ups = 0, breaks = 0, worse = 0
if (!isMainThread) { for (let i = 0; i < N; i++) {
  const unit = R() < .5 ? 'lb' : 'kg'; let t = Date.UTC(2026, 0, 1), s = fresh({ exercises: ex, legs, slow: i % 2 === 0, unit, now: t }), log = [], met = new Set(), done = 0, proven = 0; if (R() < .15) { s.off = [ex[Math.floor(R() * 5)].key]; taken++ } if (R() < .25) { s = capped(s, UNITS[unit].start + UNITS[unit].step * Math.floor(R() * 10), t); limits++ } const end = t + 182 * DAY
  while (t < end) {
    t += DAY * (R() < .07 ? 10 + Math.floor(R() * 25) : 1 + Math.floor(R() * 5)) + 1
    log = log.slice(-14); const off = weeksOff(s, log, t); if (off && R() < .7) { const r = afterBreak(s, log, t); breaks++; for (const c of r.changes) if (c.to > c.from) broken['got heavier after a break']++; s = r.state }
    // Half of the people start gently: three exercises, then six, then nine.
    const now = opened(s, log), fresh3 = now.filter(e => !met.has(e.key)); if (s.slow && fresh3.length > 3) broken['more than three new exercises in a workout']++; for (const e of now) met.add(e.key); done++
    log.push({ id: String(t), start: new Date(t).toISOString(), ex: Object.fromEntries(ex.filter(e => now.some(x => x.key === e.key) && (done < 4 || R() < .92) && !s.plan[e.key].skip).map(e => [e.id, Array.from({ length: R() < .9 ? 3 : 1 }, () => ({ type: 'normal', kg: Math.max(0, toKg(s.plan[e.key].w, unit) - (R() < .05 ? .2 : 0)), reps: R() < .93 ? 10 : 8 }))])) })
    if (R() < .05) { log.push({ ...log.at(-1), id: 'twin' + t }); twins++ } // saved twice
    if (R() < .06) { const k = ex[Math.floor(R() * 5)].key, was = s.plan[k].w, n = lighten(s, { [k]: Math.max(0, was - s.step) }, t); heavy++; if (n.plan[k].w > was || (was > 0 && n.plan[k].w >= was)) broken['heavier after "too heavy"']++; s = n }
    if (R() < .25) continue
    const had = Object.fromEntries(ex.map(e => [e.key, s.plan[e.key].w]))
    t += 36e5; const a = R() < .14 ? 'worse' : 'calm', blame = a === 'worse' && R() < .7 ? ex.filter(e => log.some(x => x.ex[e.key]) && R() < .4).map(e => e.key) : [], r = decide(s, log, a, blame, t); if (a === 'worse') worse++
    for (const c of r.changes) {
      decisions++; const p = s.plan[c.key], up = c.to - c.from; if (c.to < 0) broken['below zero']++
      if (up > 0) { ups++; const good = log.filter(x => new Date(x.start) >= new Date(p.since) && clean(x, c.key, toKg(p.w, unit), setsFor(s, x.start))), on = new Set(good.map(x => x.start)).size
        if (good.length < 2) broken['went up without two good sessions']++; else if (on < 2) broken['counted two workouts on one day as two']++; if (days(p.since, t) < 7) broken['went up on a weight younger than a week']++; if (up > UNITS[unit].step + 1e-9) broken['went up by more than one step']++; if (a === 'worse') broken['went up after a worse answer']++; if (s.open) broken['went up on the day the arm calmed down']++ }
      if (s.limit && c.to > s.limit + 1e-9) broken["went above the therapist's limit"]++
      if (a === 'worse' && (!blame.length || blame.includes(c.key)) && (!s.slow || log.some(x => x.ex[c.key])) && !c.wasSkip && !(c.to < c.from || c.skip)) broken['stayed as heavy although it was blamed']++
    }
    s = r.state; for (const k of s.off || []) if (s.plan[k].w !== had[k] || r.changes.some(c => c.key === k)) broken['changed an exercise that she took out']++
    // Every weight from an apple to a child is asked, and a yes needs a calm answer after a workout with at least that much.
    if (a === 'calm') proven = Math.max(proven, ...ex.map(e => log.at(-1) && log.some(x => (x.ex[e.key] || []).some(v => v.reps >= 10 && v.kg >= toKg(had[e.key], unit) - .01)) ? had[e.key] : 0))
    for (const w of [.5, 1, 2, 3, 5, 9, 15.5]) { const c = canLift(s, w, t); answers++; if (c?.how === 'yes' && s.limit && w > s.limit + 1e-6) broken["said yes above the therapist's limit"]++; if (c?.how === 'yes' && s.open) broken['said yes while the arm was worse']++; if (c?.how === 'yes' && w > proven + 1e-6) broken['said yes to a weight that no calm arm had lifted']++ }
  }
}
parentPort.postMessage({ decisions, ups, worse, breaks, heavy, answers, taken, limits, twins, broken }) } else {
const add = (a, b) => Object.fromEntries(Object.keys(b).map(k => [k, typeof b[k] === 'object' ? add(a?.[k], b[k]) : (a?.[k] || 0) + b[k]]))
const sum = (await Promise.all(Array.from({ length: PARTS }, (_, part) => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { part } }).on('message', ok).on('error', no))))).reduce((a, b) => add(a, b), {})
const out = { date: new Date().toISOString().slice(0, 10), histories: 5000, decisions: sum.decisions, 'weights that went up': sum.ups, 'worse answers': sum.worse, breaks: sum.breaks, 'too heavy': sum.heavy, 'exercises taken out': sum.taken, 'limits from a therapist': sum.limits, 'workouts saved twice': sum.twins, 'answers to "can I lift this?"': sum.answers, broken: sum.broken, 'broken in total': Object.values(sum.broken).reduce((a, b) => a + b) }
fs.mkdirSync('results', { recursive: true }); fs.writeFileSync('results/rules.json', JSON.stringify(out, null, 2) + '\n'); console.log(out); if (sum.ups < 1e5 || sum.heavy < 1e4 || sum.worse < 1e4 || sum.breaks < 5e3 || sum.taken < 500 || sum.limits < 1000 || sum.twins < 5e3) { console.log('Too little happened, so this check proves nothing.'); process.exit(1) }
process.exit(out['broken in total'] ? 1 : 0) }
