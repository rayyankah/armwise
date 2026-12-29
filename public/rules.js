// The whole decision, with no network and no page. Weights are in the person's own unit.
// Sources: PAL trial protocol (PMC2730488), its results in women with lymphedema (PMC5738921), and the home programme of the WISER trial (PMC5817634).
export const DAY = 864e5
export const EXERCISES = [
  { key: 'row', name: 'Row', find: ['Dumbbell Row', 'Bent Over Row (Dumbbell)'] },
  { key: 'press', name: 'Chest press', find: ['Bench Press (Dumbbell)', 'Chest Press (Dumbbell)'] },
  { key: 'raise', name: 'Front raise', find: ['Front Raise (Dumbbell)'] },
  { key: 'curl', name: 'Curl', find: ['Bicep Curl (Dumbbell)'] },
  { key: 'push', name: 'Triceps extension', find: ['Triceps Extension (Dumbbell)', 'Triceps Pushdown'] },
]
// Four exercises for the legs, as in both trials. They need no weights here, so the arm can rest and they never change the rule.
export const LEGS = [
  { key: 'squat', name: 'Chair squat', find: ['Squat (Bodyweight)'] },
  { key: 'step', name: 'Step-up', find: ['Step Up'] },
  { key: 'lunge', name: 'Lunge', find: ['Lunge', 'Reverse Lunge'] },
  { key: 'side', name: 'Side lunge', find: ['Lateral Lunge'] },
]
export const ORDER = ['row', 'press', 'squat', 'raise', 'curl', 'step', 'push', 'lunge', 'side']
export const UNITS = { lb: { kg: 0.45359237, step: 0.5, start: 1 }, kg: { kg: 1, step: 0.25, start: 0.25 } }
export const toKg = (w, unit) => Math.round(w * UNITS[unit].kg * 1e4) / 1e4
export const fromKg = (kg, unit) => kg / UNITS[unit].kg
export const REPS = 10, NEED = 2, WEEK = 7, BREAK = 10
export const days = (a, b) => (new Date(b) - new Date(a)) / DAY
const floorTo = (w, step) => Math.max(0, Math.round(w / step) * step)

// The trial built up to three sets over the first three to four weeks.
export const setsFor = (s, now) => (days(s.started, now) < 21 ? 2 : 3)

// A session counts when every working set had the planned weight and ten repetitions.
export function clean(session, template, kg, sets) {
  const work = (session.ex[template] || []).filter(x => x.type !== 'warmup')
  return work.length >= sets && work.every(x => (x.kg || 0) >= kg - 0.02 && (x.reps || 0) >= REPS)
}
const trained = (s, x) => (x.ex && s.exercises.some(e => x.ex[e.id]?.length))
export const mine = (s, sessions) => sessions.filter(x => trained(s, x) && new Date(x.start) >= new Date(s.started)).sort((a, b) => new Date(a.start) - new Date(b.start))
export const lastSession = (s, sessions) => mine(s, sessions).at(-1) || null

// s.off: exercises that she can't do, for example because of a knee or a shoulder. They stay out until she wants them back.
// The home programme taught at most three new exercises in a session, so a beginner gets three, then six, then all nine.
export function opened(s, sessions) {
  const all = [...s.exercises, ...(s.legs || [])].filter(e => !s.off?.includes(e.key)).sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key))
  return s.slow ? all.slice(0, 3 * (new Set(mine(s, sessions).map(x => new Date(x.start).toDateString())).size + 1)) : all
}

// With two sessions a week, ten days without training means that two of them were missed.
export function weeksOff(s, sessions, now) {
  const last = lastSession(s, sessions), from = Math.max(new Date(last ? last.start : s.started), new Date(s.rested || 0)), gap = days(from, now)
  return gap >= BREAK ? Math.floor((gap - 3) / WEEK) : 0
}

// The next workout falls on one of her two weekdays, and never on the day after the last one.
export function nextDay(s, sessions, now) {
  const last = lastSession(s, sessions), day = new Date(now); day.setHours(0, 0, 0, 0)
  if (!last || !s.days?.length) return day
  const from = new Date(last.start); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() + 2)
  while (!s.days.includes(from.getDay())) from.setDate(from.getDate() + 1)
  return from < day ? day : from
}

// s.limit: the highest weight for one hand that her therapist allows, or nothing. No weight goes above it.
const AT_LIMIT = 'It stays at the limit from your therapist.'
// A limit comes from a link, a file or a routine, so it can be anything. Only 0.5 to 60 lb, or the same in kilograms, counts, and it is never rounded up.
export function readLimit(v, unit) {
  const m = v && typeof v === 'object' ? [0, v.w, v.unit] : typeof v === 'number' ? [0, v, unit] : String(v ?? '').trim().match(/^(\d{1,2}(?:\.\d{1,2})?) ?(lb|kg)$/); if (!m || !UNITS[m[2]] || !UNITS[unit]) return null
  const w = +m[1], here = m[2] === unit ? w : w * UNITS[m[2]].kg / UNITS[unit].kg, down = Math.floor(here / UNITS[unit].step + 1e-6) * UNITS[unit].step
  return Number.isFinite(w) && down >= UNITS[unit].step && w * UNITS[m[2]].kg <= 27.3 ? down : null
}
export function capped(s, limit, now) {
  const n = structuredClone(s), t = new Date(now).toISOString(), top = limit ? floorTo(limit - s.step / 2 + 1e-9, s.step) : null; n.limit = limit || null
  if (limit) for (const e of s.exercises) { const p = n.plan[e.key]; if (p.w > limit + 1e-9) { p.w = Math.min(top, p.w); p.since = t } if (p.calm !== null) p.calm = Math.min(p.calm, p.w) }
  if (s.exercises.some(e => n.plan[e.key].w !== s.plan[e.key].w)) n.log = [...s.log, { at: t, plan: Object.fromEntries(s.exercises.map(e => [e.key, n.plan[e.key].skip ? null : n.plan[e.key].w])) }]
  return n
}

// answer: 'calm' or 'worse'. suspects: the exercises she blames. An empty list means she can't tell.
export function decide(s, sessions, answer, suspects, now) {
  // A workout with a date in the future does not count. An hour is left for clocks that differ.
  const step = s.step, own = mine(s, sessions).filter(x => new Date(x.start) <= +new Date(now) + 36e5), n = structuredClone(s), changes = [], t = new Date(now).toISOString()
  const wasOpen = !!s.open
  if (answer === 'worse') n.open = s.open || t; else n.open = null
  for (const e of s.exercises.filter(e => !s.off?.includes(e.key))) {
    const p = n.plan[e.key], from = p.w, was = p.skip, since = own.filter(x => new Date(x.start) >= new Date(p.since) && x.ex[e.id]?.length)
    let why
    if (answer === 'worse') {
      if (s.slow && !own.some(x => x.ex[e.id]?.length)) why = '' // she has not done this one yet
      else if (suspects.length && !suspects.includes(e.key)) why = p.skip ? 'Still left out.' : ''
      else if (p.skip) why = 'Still left out.'
      else {
        const lower = p.calm !== null && p.calm < p.w ? p.calm : floorTo(p.w - step, step)
        if (p.w <= 0) { p.skip = true; p.since = t; why = 'Left out until the arm is back to usual.' }
        else { p.w = Math.min(lower, p.w - step); p.w = Math.max(0, p.w); p.since = t; why = 'It goes down because the arm got worse.' }
        if (p.calm !== null) p.calm = Math.min(p.calm, p.w)
      }
    } else {
      // Two workouts on the same day count once, for example when one was saved twice.
      const good = new Set(since.filter(x => clean(x, e.id, toKg(p.w, s.unit), setsFor(s, x.start))).map(x => new Date(x.start).toDateString())).size
      if (p.skip) { p.skip = false; p.since = t; why = 'The arm is back to usual, so this one is back in.' }
      else {
        if (since.some(x => clean(x, e.id, toKg(p.w, s.unit), 1))) p.calm = Math.max(p.calm ?? 0, p.w)
        if (wasOpen) why = 'It stays the same because the arm only just got better.'
        else if (good >= NEED && s.limit && p.w + step > s.limit + 1e-9) why = AT_LIMIT
        else if (good >= NEED && days(s.slow && p.since === s.started ? since[0].start : p.since, now) >= WEEK) { p.w += step; p.since = t; why = 'It goes up after two full workouts if the arm feels as usual.' }
        else if (good >= NEED) why = 'It stays the same for at least a week.'
        else if (!since.length) why = 'No workout with this weight yet.'
        else why = good ? 'It can go up after one more full workout.' : 'It can go up after two workouts with ten in every set.'
      }
    }
    changes.push({ key: e.key, name: e.name, from, to: p.w, skip: p.skip, wasSkip: was, why })
  }
  n.checks = [...s.checks, { at: t, answer, suspects, session: own.at(-1)?.id || null }]
  n.log = [...s.log, { at: t, plan: Object.fromEntries(s.exercises.map(e => [e.key, n.plan[e.key].skip ? null : n.plan[e.key].w])) }]
  return { state: n, changes, therapist: answer === 'worse' && wasOpen && days(s.open, now) >= WEEK }
}

// She said "too heavy" in the middle of a workout. The next one starts with the weight she finished with.
export function lighten(s, to, now) {
  const n = structuredClone(s), t = new Date(now).toISOString()
  for (const [k, w] of Object.entries(to)) { const p = n.plan[k]; if (!p || !(w < p.w)) continue; p.w = Math.max(0, w); p.since = t; if (p.calm !== null) p.calm = Math.min(p.calm, p.w) }
  n.log = [...s.log, { at: t, plan: Object.fromEntries(s.exercises.map(e => [e.key, n.plan[e.key].skip ? null : n.plan[e.key].w])) }]
  return n
}

// Rebuilds her plan on a new phone from her own workouts in Hevy. weights: what the routine says now. note: the answer she let Armwise write on the workout.
export function rebuild(s, workouts) {
  const list = workouts.filter(x => s.exercises.some(e => x.ex[e.id]?.length)).sort((a, b) => new Date(a.start) - new Date(b.start)); if (!list.length) return s
  const n = structuredClone(s), step = w => Math.round(w / s.step) * s.step, top = (x, e) => { const l = (x.ex[e.id] || []).filter(v => v.type !== 'warmup'); return l.length ? step(fromKg(Math.max(...l.map(v => v.kg || 0)), s.unit)) : null }
  n.started = list[0].start; n.log = []; n.checks = []; n.slow = list.length < 3; let was = {}
  for (const x of list) {
    const plan = Object.fromEntries(s.exercises.map(e => [e.key, top(x, e) ?? was[e.key] ?? UNITS[s.unit].start]))
    if (JSON.stringify(plan) !== JSON.stringify(was)) n.log.push({ at: x.start, plan }); was = plan
    if (x.note) n.checks.push({ at: new Date(+new Date(x.start) + DAY).toISOString(), answer: x.note.answer, suspects: x.note.suspects, session: x.id })
  }
  for (const e of s.exercises) {
    const p = n.plan[e.key], same = [...list].reverse().filter(x => x.ex[e.id]?.length), i = same.findIndex(x => top(x, e) !== p.w), run = i < 0 ? same : same.slice(0, i)
    p.since = run.length ? run.at(-1).start : s.started
    const fine = list.filter(x => x.note?.answer === 'calm' && x.ex[e.id]?.length).map(x => top(x, e)).filter(w => w <= p.w); p.calm = fine.length ? Math.max(...fine) : null
  }
  if (JSON.stringify(was) !== JSON.stringify(Object.fromEntries(s.exercises.map(e => [e.key, n.plan[e.key].w])))) n.log.push({ at: s.started, plan: Object.fromEntries(s.exercises.map(e => [e.key, n.plan[e.key].w])) })
  const bad = n.checks.at(-1)?.answer === 'worse' ? n.checks.slice(n.checks.findLastIndex(c => c.answer !== 'worse') + 1)[0] : null; n.open = bad ? bad.at : null
  return n
}

// After two or more missed sessions the trial's trainers went back to a lighter weight. How much lighter is our choice, and she can refuse it.
export function afterBreak(s, sessions, now) {
  const weeks = weeksOff(s, sessions, now), n = structuredClone(s), changes = [], t = new Date(now).toISOString()
  for (const e of s.exercises) {
    const p = n.plan[e.key], from = p.w; p.w = Math.max(Math.min(from, UNITS[s.unit].start), from - s.step * weeks)
    if (p.w !== from) p.since = t
    if (p.calm !== null) p.calm = Math.min(p.calm, p.w)
    changes.push({ key: e.key, name: e.name, from, to: p.w, skip: p.skip, wasSkip: p.skip, why: p.w === from ? 'This is already the starting weight.' : 'It goes down after the break.' })
  }
  n.rested = t; n.log = [...s.log, { at: t, plan: Object.fromEntries(s.exercises.map(e => [e.key, n.plan[e.key].skip ? null : n.plan[e.key].w])) }]
  return { state: n, changes, weeks }
}

export function fresh({ exercises, unit, step, now, weights = {}, ...rest }) {
  const t = new Date(now).toISOString(), plan = {}
  for (const e of exercises) plan[e.key] = { w: weights[e.key] ?? UNITS[unit].start, since: t, calm: null, skip: false }
  return { v: 2, unit, step: step || UNITS[unit].step, exercises, plan, started: t, open: null, checks: [], log: [{ at: t, plan: Object.fromEntries(exercises.map(e => [e.key, plan[e.key].w])) }], home: {}, ...rest }
}

// The heaviest weight that the arm has taken without trouble.
export function best(s) {
  const c = s.exercises.map(e => s.plan[e.key].calm).filter(x => x !== null)
  return c.length ? Math.max(...c) : 0
}

// Her own workouts answer how heavy is too heavy. w: what one hand would carry. The dates count on a good week every week.
export function canLift(s, w, now) {
  if (s.open || s.stopped || !(w > 0 && w <= 300)) return null
  const b = best(s), used = s.exercises.filter(e => !s.off?.includes(e.key) && !s.plan[e.key].skip); if (w <= b + 1e-6) return { how: 'yes' }
  const top = used.reduce((m, e) => (!m || s.plan[e.key].w > m.w || (s.plan[e.key].w === m.w && s.plan[e.key].since < m.since) ? s.plan[e.key] : m), null); if (!top) return null
  const weeks = Math.ceil((w - top.w) / s.step - 1e-6); if (weeks <= 0) return { how: 'next' }
  if (s.limit && w > s.limit + 1e-6) return { how: w / 2 <= b + 1e-6 ? 'both' : 'limit' }
  return { how: w / 2 <= b + 1e-6 ? 'both' : 'later', at: Math.max(+new Date(now) + DAY, +new Date(top.since) + (weeks * WEEK + 2) * DAY) }
}

// Arm size: the trial sent a woman for a check when the arm grew 5% and the gap between both arms grew 5% too.
export function armChange(first, last, side) {
  const o = side === 'left' ? 'right' : 'left', out = []
  for (const part of ['bicep', 'forearm']) {
    const a = first[`${side}_${part}_cm`], b = last[`${side}_${part}_cm`], c = first[`${o}_${part}_cm`], d = last[`${o}_${part}_cm`]
    if (![a, b, c, d].every(x => x > 0)) continue
    const arm = (b - a) / a, gap = (b - d) / d - (a - c) / c
    out.push({ part, arm, gap, check: arm >= 0.05 - 1e-9 && gap >= 0.05 - 1e-9 })
  }
  return out
}
