// Runs 5,000 made-up half years through the rules and counts every broken promise. The same seed gives the same numbers.
import fs from 'node:fs'; import { fresh, decide, lighten, opened, LEGS, afterBreak, weeksOff, clean, toKg, setsFor, days, EXERCISES, UNITS, DAY } from '../public/rules.js'
let seed = 20261226; const R = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647 }
const ex = EXERCISES.map(e => ({ key: e.key, name: e.name, id: e.key })), N = 5000, broken = { 'went up without two good sessions': 0, 'went up on a weight younger than a week': 0, 'went up by more than one step': 0, 'went up after a worse answer': 0, 'went up on the day the arm calmed down': 0, 'stayed as heavy although it was blamed': 0, 'got heavier after a break': 0, 'below zero': 0, 'more than three new exercises in a workout': 0, 'heavier after "too heavy"': 0 }
const legs = LEGS.map(e => ({ key: e.key, name: e.name, id: e.key })); let heavy = 0
let decisions = 0, ups = 0, breaks = 0, worse = 0
for (let i = 0; i < N; i++) {
  const unit = R() < .5 ? 'lb' : 'kg'; let t = Date.UTC(2026, 0, 1), s = fresh({ exercises: ex, legs, slow: i % 2 === 0, unit, now: t }), log = [], met = new Set(), done = 0; const end = t + 182 * DAY
  while (t < end) {
    t += DAY * (R() < .07 ? 10 + Math.floor(R() * 25) : 1 + Math.floor(R() * 5)) + 1
    log = log.slice(-14); const off = weeksOff(s, log, t); if (off && R() < .7) { const r = afterBreak(s, log, t); breaks++; for (const c of r.changes) if (c.to > c.from) broken['got heavier after a break']++; s = r.state }
    // Half of the people start gently: three exercises, then six, then nine.
    const now = opened(s, log), fresh3 = now.filter(e => !met.has(e.key)); if (s.slow && fresh3.length > 3) broken['more than three new exercises in a workout']++; for (const e of now) met.add(e.key); done++
    log.push({ id: String(t), start: new Date(t).toISOString(), ex: Object.fromEntries(ex.filter(e => now.some(x => x.key === e.key) && (done < 4 || R() < .92) && !s.plan[e.key].skip).map(e => [e.id, Array.from({ length: R() < .9 ? 3 : 1 }, () => ({ type: 'normal', kg: Math.max(0, toKg(s.plan[e.key].w, unit) - (R() < .05 ? .2 : 0)), reps: R() < .93 ? 10 : 8 }))])) })
    if (R() < .06) { const k = ex[Math.floor(R() * 5)].key, was = s.plan[k].w, n = lighten(s, { [k]: Math.max(0, was - s.step) }, t); heavy++; if (n.plan[k].w > was || (was > 0 && n.plan[k].w >= was)) broken['heavier after "too heavy"']++; s = n }
    if (R() < .25) continue
    t += 36e5; const a = R() < .14 ? 'worse' : 'calm', blame = a === 'worse' && R() < .7 ? ex.filter(e => log.some(x => x.ex[e.key]) && R() < .4).map(e => e.key) : [], r = decide(s, log, a, blame, t); if (a === 'worse') worse++
    for (const c of r.changes) {
      decisions++; const p = s.plan[c.key], up = c.to - c.from; if (c.to < 0) broken['below zero']++
      if (up > 0) { ups++; const good = log.filter(x => new Date(x.start) >= new Date(p.since) && clean(x, c.key, toKg(p.w, unit), setsFor(s, x.start))).length
        if (good < 2) broken['went up without two good sessions']++; if (days(p.since, t) < 7) broken['went up on a weight younger than a week']++; if (up > UNITS[unit].step + 1e-9) broken['went up by more than one step']++; if (a === 'worse') broken['went up after a worse answer']++; if (s.open) broken['went up on the day the arm calmed down']++ }
      if (a === 'worse' && (!blame.length || blame.includes(c.key)) && (!s.slow || log.some(x => x.ex[c.key])) && !c.wasSkip && !(c.to < c.from || c.skip)) broken['stayed as heavy although it was blamed']++
    }
    s = r.state
  }
}
const out = { date: '2026-12-29', histories: N, decisions, 'weights that went up': ups, 'worse answers': worse, breaks, 'too heavy': heavy, broken, 'broken in total': Object.values(broken).reduce((a, b) => a + b) }
fs.mkdirSync('results', { recursive: true }); fs.writeFileSync('results/rules.json', JSON.stringify(out, null, 2) + '\n'); console.log(out); if (ups < 1e5 || heavy < 1e4 || worse < 1e4 || breaks < 5e3) { console.log('Too little happened, so this check proves nothing.'); process.exit(1) }
process.exit(out['broken in total'] ? 1 : 0)
