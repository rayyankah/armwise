// Counts out loud, because nobody can look at a screen while lying on their back with two weights.
let on = localStorage.getItem('armwise:sound') !== 'off', ctx = null
const clips = {}
export const NAMES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'ready', 'rest', 'stretch', 'next', 'done']
export const sound = () => on
export function setSound(v) { on = v; try { localStorage.setItem('armwise:sound', v ? 'on' : 'off') } catch {} ; if (!v) stop() }
// Browsers allow sound only after a press, so this runs from the start button.
export function wake() {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume?.()
  for (const n of NAMES) clips[n] ||= fetch(`/voice/${n}.mp3`).then(r => (r.ok ? r.arrayBuffer() : null)).then(b => b && ctx.decodeAudioData(b)).catch(() => null)
}
let playing = null
export function stop() { try { playing?.stop() } catch {} ; playing = null }
export async function speak(name) {
  if (!on || !ctx || !clips[name]) return
  const b = await clips[name]; if (!b || !on) return
  stop(); const n = ctx.createBufferSource(); n.buffer = b; n.connect(ctx.destination); n.start(); playing = n
}
