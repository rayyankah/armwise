// A side view of a person doing each exercise. Angles: 0 points down, 90 forward, 180 up.
const UP = 62, FORE = 60
// A dumbbell seen from the end is a hexagon.
const hex = r => 'M' + Array.from({ length: 6 }, (_, i) => `${(Math.cos(i * Math.PI / 3) * r).toFixed(1)} ${(Math.sin(i * Math.PI / 3) * r).toFixed(1)}`).join('L') + 'Z'
const neckLine = (n, h) => `x1="${n[0]}" y1="${n[1]}" x2="${h[0]}" y2="${h[1]}"`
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
    <g class="far"><polyline data-far/><path d="${hex(18)}" data-fw/></g>
    <g class="body"><line class="neck" ${neckLine(m.neck, m.head)}/><polyline class="leg" points="${pts(m.legs)}"/><line class="torso" x1="${m.hip[0]}" y1="${m.hip[1]}" x2="${m.neck[0]}" y2="${m.neck[1]}"/><circle class="skull" cx="${m.head[0]}" cy="${m.head[1]}" r="24"/></g>
    <polyline class="arm" data-near/><g data-nw><path class="weight" d="${hex(20)}"/><path class="grip" d="${hex(6)}"/></g></svg>`
}
// k runs from 0 (weights down) to 1 (weights up).
export function pose(svg, key, k) {
  const m = MOVES[key]; if (!svg || !m) return
  const mix = i => m.from[i] + (m.to[i] - m.from[i]) * k
  const arm = s => { const e = at(s, mix(0), UP), h = at(e, mix(1), FORE); return [s, e, h] }
  const near = arm(m.neck), far = arm([m.neck[0] + 9, m.neck[1] - 5]), $ = q => svg.querySelector(q)
  $('[data-near]').setAttribute('points', pts(near)); $('[data-far]').setAttribute('points', pts(far))
  for (const [q, p] of [['[data-nw]', near[2]], ['[data-fw]', far[2]]]) $(q).setAttribute('transform', `translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})`)
}
// One repetition: up, a short hold, down slowly, a short hold.
export const REP = 3400
const ease = x => x * x * (3 - 2 * x)
export function lift(ms) {
  const t = (ms % REP) / REP
  return t < .34 ? ease(t / .34) : t < .42 ? 1 : t < .92 ? 1 - ease((t - .42) / .5) : 0
}

/* The legs, the warm-up and the stretches. Here the hips, feet and hands are given, and the knees and elbows are worked out. */
const THIGH = 56, SHIN = 54
const joint = (a, b, l1, l2, bend) => {
  const d = Math.min(Math.hypot(b[0] - a[0], b[1] - a[1]), l1 + l2 - .5), t = Math.atan2(b[1] - a[1], b[0] - a[0]) + bend * Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))))
  return [a[0] + Math.cos(t) * l1, a[1] + Math.sin(t) * l1]
}
const mixed = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), up = ([x, y], dx, dy) => [x + dx, y + dy]
const CHAIR = '<path class="bench" d="M54 176V315M54 270H122M116 270V315"/>', STEP = '<path class="bench" d="M172 315V284H262V315"/>', WALL = '<path class="bench" d="M272 40V315"/>'
const tall = { hip: [150, 196], neck: [150, 96], head: [154, 58] }
// Every pose gives hip, neck, head, both feet and both hands. k runs from 0 to 1, n counts the repetitions.
export const BODY = {
  squat: { how: 'Stand in front of a chair with your arms out. Sit down slowly until you touch it, then stand up.', low: true, set: CHAIR, at: k => { const hip = mixed([150, 197], [106, 246], k), neck = mixed([150, 97], [146, 155], k), hand = mixed([232, 128], [252, 168], k); return { hip, neck, head: up(neck, 4 + 12 * k, -38), feet: [[146, 306], [156, 306]], hands: [hand, up(hand, 5, -5)] } } },
  step: { how: 'Step up onto a low step with one foot, then bring the other foot up. Step back down. Start with the other foot next time.', set: STEP, at: k => { const hip = mixed([146, 200], [206, 166], k), neck = mixed([152, 101], [208, 66], k), free = mixed([140, 306], [212, 276], k); if (k > 0 && k < 1) free[1] -= 34 * Math.sin(Math.PI * k); return { hip, neck, head: up(neck, 5, -38), feet: [[202, 276], free], hands: [up(hip, 14, 14), up(hip, 6, 12)] } } },
  lunge: { how: 'Stand with one foot well in front of the other. Bend both knees, then come up. Change legs after five.', low: true, at: k => { const hip = mixed([150, 209], [152, 250], k), neck = up(hip, 2, -100); return { hip, neck, head: up(neck, 4, -38), feet: [[202, 306], [94, 302]], hands: [up(hip, 12, -14), up(hip, 6, -16)] } } },
  side: { how: 'Stand with your feet wide apart. Bend one knee and lean to that side, then come back. Take turns.', low: true, front: true, at: (k, n = 0) => { const s = n % 2 ? -1 : 1, hip = mixed([150, 206], [150 + 43 * s, 241], k), neck = up(hip, 8 * s * k, -99); return { hip, neck, head: up(neck, 0, -39), feet: [[196, 306], [104, 306]], hands: [up(neck, 10, 46), up(neck, -10, 46)] } } },
  walk: { at: k => { const s = Math.sin(k * Math.PI * 2), a = Math.max(0, s), b = Math.max(0, -s); return { ...tall, hip: [150, 197], feet: [[148 + 20 * a, 306 - 48 * a], [156 + 20 * b, 306 - 48 * b]], hands: [[160 - 50 * s, 196 - 10 * Math.abs(s)], [168 + 50 * s, 192 - 10 * Math.abs(s)]] } } },
  reach: { at: k => ({ ...tall, feet: [[148, 306], [158, 306]], hands: [[160, -17 - 5 * k], [168, -15 - 5 * k]] }) },
  open: { at: k => ({ hip: [150, 196], neck: [153, 96], head: [160, 58], feet: [[148, 306], [158, 306]], hands: [[100 - 8 * k, 194 - 9 * k], [104 - 8 * k, 191 - 9 * k]], back: true }) },
  thigh: { set: WALL, at: k => ({ ...tall, feet: [[118 - 3 * k, 210 - 3 * k], [152, 306]], toe: [-9, -17], hands: [[118 - 3 * k, 206 - 3 * k], [262, 134]] }) },
  calf: { set: WALL, at: k => ({ hip: [160 + 4 * k, 215], neck: [194 + 4 * k, 121], head: [206 + 4 * k, 85], feet: [[92, 304], [198, 306]], hands: [[262, 142], [262, 136]] }) },
}
export function body(key) {
  const m = BODY[key], tops = [0, .5, 1].map(k => { const p = m.at(k); return Math.min(p.head[1] - 24, ...p.hands.map(h => h[1] - 10)) }), top = Math.min(6, Math.floor(Math.min(...tops) - 6))
  return `<svg class="figure legs" viewBox="20 ${top} 300 ${318 - top}" role="img" aria-label="A person doing this"><line class="ground" x1="30" x2="310" y1="315" y2="315"/>${m.set || ''}
    <g class="far"><polyline data-farleg/><polyline class="thin" data-fararm/></g><g class="body"><line class="neck" data-neck/><line class="torso" data-torso/><circle class="skull" r="24" data-skull/></g>
    <polyline class="${LIGHT.has(key) ? 'leg soft-leg' : 'leg'}" data-leg/><polyline class="${LIGHT.has(key) ? 'arm' : 'arm soft-arm'}" data-arm/></svg>`
}
const LIGHT = new Set(['reach', 'open'])
export function bodyPose(svg, key, k, n = 0) {
  const m = BODY[key]; if (!svg || !m) return
  const p = m.at(k, n), $ = q => svg.querySelector(q), set = (e, o) => { for (const [a, v] of Object.entries(o)) e.setAttribute(a, typeof v === 'number' ? v.toFixed(1) : v) }
  const leg = (f, i) => { const hip = m.front ? up(p.hip, i ? -7 : 7, 0) : p.hip; return pts([hip, joint(hip, f, THIGH, SHIN, m.front && i ? 1 : -1), f, up(f, ...(!i && p.toe || [m.front ? (i ? -16 : 16) : 20, 0]))]) }
  const arm = (h, i) => { const s = m.front ? up(p.neck, i ? -16 : 16, 4) : i ? up(p.neck, 9, -5) : p.neck; return pts([s, joint(s, h, UP, FORE, m.front ? (i ? 1 : -1) : 1), h]) }
  set($('[data-leg]'), { points: leg(p.feet[0], 0) }); set($('[data-farleg]'), { points: leg(p.feet[1], 1) }); set($('[data-arm]'), { points: arm(p.hands[0], 0) }); set($('[data-fararm]'), { points: arm(p.hands[1], 1) })
  set($('[data-torso]'), { x1: p.hip[0], y1: p.hip[1], x2: p.neck[0], y2: p.neck[1] }); set($('[data-neck]'), { x1: p.neck[0], y1: p.neck[1], x2: p.head[0], y2: p.head[1] }); set($('[data-skull]'), { cx: p.head[0], cy: p.head[1] })
}
// For the legs the slow part comes first: down, a short stop, and up again.
export const dip = ms => { const t = (ms % REP) / REP; return t < .5 ? ease(t / .5) : t < .58 ? 1 : t < .92 ? 1 - ease((t - .58) / .34) : 0 }

export const STRETCHES = [
  { key: 'reach', name: 'Reach up', how: 'Lift both arms as high as is comfortable.' },
  { key: 'open', name: 'Open your chest', how: 'Join your hands behind your back and lift them a little.' },
  { key: 'thigh', name: 'Thigh, first leg', how: 'Hold on to a wall and pull your foot up behind you.' },
  { key: 'thigh', name: 'Thigh, other leg', how: 'Hold on to a wall and pull your foot up behind you.' },
  { key: 'calf', name: 'Calf, first leg', how: 'Lean on a wall with one leg straight behind you and the heel down.' },
  { key: 'calf', name: 'Calf, other leg', how: 'Lean on a wall with one leg straight behind you and the heel down.' },
]
