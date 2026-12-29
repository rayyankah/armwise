// How Armwise changes a routine in Hevy. The server uses this file, and the judges' page shows with it what would be sent.
export const TITLE = 'Armwise', SKIP = 'Skip this one for now.', NOTES = 'Armwise sets these weights. Your other changes to this routine are kept.'
// The therapist's limit is pinned to each exercise with a weight. She sees it while she lifts, and a new phone finds it there.
// The note of the routine itself can't hold it, because Hevy never sends that note back.
const CAP = /^Highest weight: (\d{1,2}(?:\.\d{1,2})?) (lb|kg)\.$/, pins = (i, limit) => [...(i.skip ? [{ content: SKIP }] : []), ...(limit && i.kg !== null ? [{ content: `Highest weight: ${limit.w} ${limit.unit}.` }] : [])]
// If the notes differ, the lowest one counts.
export function limitIn(routine) {
  const found = (routine.exercises || []).flatMap(e => e.pinned_notes || []).map(n => String(n.content).match(CAP)).filter(Boolean).map(m => ({ w: +m[1], unit: m[2] }))
  return found.sort((a, b) => a.w * (a.unit === 'lb' ? 0.45359237 : 1) - b.w * (b.unit === 'lb' ? 0.45359237 : 1))[0] || null
}
export const copy = s => ({ type: s.type, weight_kg: s.weight_kg ?? null, reps: s.reps ?? null, distance_meters: s.distance_meters ?? null, duration_seconds: s.duration_seconds ?? null, custom_metric: s.custom_metric ?? null, ...(s.rep_range && { rep_range: s.rep_range }) })
export const blank = (i, limit) => ({ exercise_template_id: i.id, superset_id: null, rest_seconds: 60, pinned_notes: pins(i, limit), sets: Array.from({ length: i.sets }, () => ({ type: 'normal', weight_kg: i.skip ? 0 : i.kg, reps: 10 })) })
// Hevy replaces the whole routine, so everything the person added is copied back unchanged.
export function merge(routine, list, limit) {
  const by = new Map(list.map(i => [i.id, i])), met = new Set(), missing = []
  const exercises = routine.exercises.filter(e => !by.get(e.exercise_template_id)?.gone).map(e => {
    const old = (e.pinned_notes || []).map(n => ({ content: n.content })), i = by.get(e.exercise_template_id)
    const base = { exercise_template_id: e.exercise_template_id, superset_id: e.superset_id ?? null, rest_seconds: e.rest_seconds ?? null }
    if (!i) return { ...base, pinned_notes: old, sets: e.sets.map(copy) }
    met.add(i.id) // if the exercise stands in the routine twice, both get the new weight
    const warm = e.sets.filter(s => s.type === 'warmup').map(copy)
    return { ...base, pinned_notes: [...old.filter(n => n.content !== SKIP && !CAP.test(n.content)), ...pins(i, limit)], sets: [...warm, ...blank(i).sets] }
  })
  // An exercise that is new in her plan is added. One that she took out of the routine herself stays out.
  for (const i of list) if (met.has(i.id) || i.gone) continue; else if (i.add) exercises.push(blank(i, limit)); else missing.push(i.id)
  return { exercises, missing }
}
export const seen = r => r.exercises.map(e => ({ id: e.exercise_template_id, title: e.title, kg: e.sets.filter(s => s.type !== 'warmup').map(s => s.weight_kg ?? 0) }))
