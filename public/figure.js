// A side view of a person doing each exercise. Angles: 0 points down, 90 forward, 180 up.
const UP = 62, FORE = 60
const stand = { hip: [150, 196], neck: [150, 96], head: [154, 58], legs: [[150, 196], [152, 252], [148, 306], [168, 306]] }
export const MOVES = {
  row: { how: 'Lean forward with a flat back. Pull both weights up to your waist, then let them down slowly.', hip: [112, 176], neck: [196, 118], head: [232, 92], legs: [[112, 176], [134, 240], [114, 306], [134, 306]], from: [4, 2], to: [-72, 14] },
  press: { how: 'Lie on your back. Push both weights straight up, then let them down slowly.', hip: [206, 214], neck: [110, 214], head: [68, 206], legs: [[206, 214], [256, 206], [258, 306], [278, 306]], bench: true, from: [78, 178], to: [176, 180] },
  raise: { how: 'Stand tall. Lift both weights in front of you to shoulder height, then let them down slowly.', ...stand, from: [4, 8], to: [88, 91] },
  curl: { how: 'Keep your elbows at your sides. Bend your arms to bring the weights up, then let them down slowly.', ...stand, from: [2, 8], to: [8, 142] },
  push: { how: 'Start with your hands behind your head. Straighten your arms up, then bend them slowly.', ...stand, from: [168, 292], to: [174, 182] },
}
const at = ([x, y], deg, len) => { const a = deg * Math.PI / 180; return [x + Math.sin(a) * len, y + Math.cos(a) * len] }
const pts = l => l.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ')

export function figure(key) {
  const m = MOVES[key]
  // Some moves go overhead, so the picture is made tall enough for the weight at its highest point.
  const high = Math.min(...[0, .25, .5, .75, 1].map(k => { const mix = i => m.from[i] + (m.to[i] - m.from[i]) * k; return at(at(m.neck, mix(0), UP), mix(1), FORE)[1] })), top = Math.min(6, Math.floor(high - 28))
  return `<svg class="figure" viewBox="20 ${top} 300 ${318 - top}" role="img" aria-label="A person doing this exercise">
    <line class="ground" x1="30" x2="310" y1="315" y2="315"/>${m.bench ? '<path class="bench" d="M52 238H226M76 238V315M204 238V315"/>' : ''}
    <g class="far"><polyline data-far/><circle r="15" data-fw/></g>
    <g class="body"><polyline class="leg" points="${pts(m.legs)}"/><line class="torso" x1="${m.hip[0]}" y1="${m.hip[1]}" x2="${m.neck[0]}" y2="${m.neck[1]}"/><circle class="skull" cx="${m.head[0]}" cy="${m.head[1]}" r="24"/></g>
    <polyline class="arm" data-near/><circle class="weight" r="17" data-nw/><circle class="grip" r="5" data-ng/></svg>`
}
// k runs from 0 (weights down) to 1 (weights up).
export function pose(svg, key, k) {
  const m = MOVES[key]; if (!svg || !m) return
  const mix = i => m.from[i] + (m.to[i] - m.from[i]) * k
  const arm = s => { const e = at(s, mix(0), UP), h = at(e, mix(1), FORE); return [s, e, h] }
  const near = arm(m.neck), far = arm([m.neck[0] + 9, m.neck[1] - 5]), $ = q => svg.querySelector(q)
  $('[data-near]').setAttribute('points', pts(near)); $('[data-far]').setAttribute('points', pts(far))
  for (const [q, p] of [['[data-nw]', near[2]], ['[data-ng]', near[2]], ['[data-fw]', far[2]]]) { const c = $(q); c.setAttribute('cx', p[0].toFixed(1)); c.setAttribute('cy', p[1].toFixed(1)) }
}
// One repetition: up, a short hold, down slowly, a short hold.
export const REP = 3400
const ease = x => x * x * (3 - 2 * x)
export function lift(ms) {
  const t = (ms % REP) / REP
  return t < .34 ? ease(t / .34) : t < .42 ? 1 : t < .92 ? 1 - ease((t - .42) / .5) : 0
}
