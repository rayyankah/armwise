// Ready situations with Ruth, who is fictional. The judges' page opens them with ?scene=.
import { DAY, capped, toKg } from './rules.js'; import { ruth, session } from './sample.js'
const NAMES = ['week', 'worse', 'fever', 'once', 'limit'], want = globalThis.location ? new URLSearchParams(location.search).get('scene') : null
export const SCENE = NAMES.includes(want) ? want : null
export function scene(now, name = SCENE) {
  let { s, sessions } = ruth(now); const last = session(s, now)
  // Here the second workout was cut short: seven repetitions instead of ten.
  if (name === 'once') last.ex = Object.fromEntries(Object.entries(last.ex).map(([id, l]) => [id, l.map(x => ({ ...x, reps: 7 }))]))
  if (name === 'limit') s = capped(s, 5, now)
  return { s: { ...s, ahead: 1.01 }, made: [...sessions, last] }
}
