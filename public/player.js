// The workout itself. One exercise at a time: the figure sets the pace, the voice counts, and the page fills up with every repetition.
import { figure, pose, lift, MOVES, REP, BODY, body, bodyPose, dip, STRETCHES } from './figure.js'
import { art, equals, hold } from './things.js'
import { speak, stop, wake, sound, setSound } from './voice.js'

const REST = 60, LEAD = 3000, REPS = 10, WARM = 600, HOLD = 30, mmss = n => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`
const SHOE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M2.6 16.6V6.9c2.3 1.4 4.6 1 6-.9l4.6 4.9c1.3 1.3 3.2 1.6 5 2.1 2.2.6 3.4 1.6 3.4 3.6zM2.6 18.2h19v1.1a1.2 1.2 0 0 1-1.2 1.2H3.8a1.2 1.2 0 0 1-1.2-1.2z"/></svg>'
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)

/* list: [{ key, name, w, sets, leg }], step: how much lighter "Too heavy" makes a weight, warm: start with the warm-up, who: 'Ruth' or '', say: weight => text, end: result => void, leave: () => void, saved: an unfinished workout */
export function play({ list, unit, step: less, who, say, end, leave, saved, keep, example, closed, warm }) {
  const box = document.createElement('div'), back = document.activeElement
  box.className = 'player'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Workout')
  document.body.append(box); document.body.classList.add('locked'); const under = [...document.body.children].filter(e => e !== box && e.tagName !== 'SCRIPT'); under.forEach(e => { e.inert = true })
  if (saved?.keys) list = saved.keys.map(k => list.find(e => e.key === k)).filter(Boolean)
  let total = list.reduce((n, e) => n + e.sets, 0) * REPS
  let g = saved || { i: 0, set: 0, start: new Date().toISOString(), done: Object.fromEntries(list.map(e => [e.key, []])), hurt: [], lighter: {} }
  g.lighter ||= {}; for (const e of list) if (g.lighter[e.key] !== undefined) e.w = g.lighter[e.key]
  let turn = 0 // which stretch
  let phase = 'ready', clock = 0, count = 0, spoken = 0, paused = false, prev = 0, raf = 0, lock = null, asking = false
  const $ = q => box.querySelector(q), now = () => list[g.i], sets = () => Object.entries(g.done).flatMap(([key, l]) => l.map(x => ({ ...x, key })))
  for (const e of list) if (e.leg) e.low = !!BODY[e.key].low
  const reps = () => sets().reduce((n, x) => n + x.reps, 0)
  const match = w => equals([{ w, reps: 1 }], unit)

  box.innerHTML = `<div class="level" aria-hidden="true"></div>
    <div class="ptop"><button class="plain" data-p="leave">Leave</button><p class="where"></p><button class="plain" data-p="sound"></button></div>
    <div class="stage"><div class="show"></div><div class="tell" aria-live="polite"></div></div>
    <div class="row pbar"></div>`
  const soundLabel = () => { $('[data-p=sound]').textContent = sound() ? 'Sound on' : 'Sound off' }
  soundLabel()

  const level = extra => box.style.setProperty('--level', Math.min(1, (reps() + extra) / total).toFixed(4))
  const buttons = html => { $('.pbar').innerHTML = html }
  const tell = html => { const t = $('.tell'); t.innerHTML = html; t.classList.remove('in'); void t.offsetWidth; t.classList.add('in') }
  const save = () => keep?.(g)

  const drawn = e => (e.leg ? body(e.key) : figure(e.key))
  // Both trials began every session with ten minutes of easy movement.
  function warmup() {
    phase = 'warm'; clock = 0; $('.where').textContent = 'Warm-up'; $('.show').innerHTML = body('walk')
    tell(`<h2>Warm up first</h2><p class="count small"><span data-left>${mmss(WARM)}</span></p><p>Put on your sleeve if you have one. Then walk on the spot, or go for a short walk.</p>`)
    buttons(`<button class="main" data-p="warm">I'm warm</button>${example ? '<button class="plain" data-p="skip">Skip to the end</button>' : ''}`); focus('[data-p=warm]')
  }
  // They ended with stretches of 30 seconds.
  function stretch() {
    phase = 'cool'; clock = 0; const t = STRETCHES[turn]; $('.where').textContent = `Stretch ${turn + 1} of ${STRETCHES.length}`; $('.show').innerHTML = body(t.key)
    tell(`<h2>${t.name}</h2><p class="count small"><span data-left>${mmss(HOLD)}</span></p><p>${t.how}</p>`)
    buttons(`<button class="main" data-p="stretched">${turn + 1 < STRETCHES.length ? 'Next stretch' : 'Done'}</button>${turn + 1 < STRETCHES.length ? '<button class="plain" data-p="cooled">Skip the stretches</button>' : ''}`); focus('[data-p=stretched]')
  }
  const stretched = () => { turn++; if (turn < STRETCHES.length) { speak('next'); stretch() } else finish() }
  const over = () => (sets().length ? (speak('stretch'), turn = 0, stretch()) : finish())
  function ready() {
    phase = 'ready'; clock = 0; count = 0; paused = false; const e = now(), m = match(e.w), tip = e.leg ? '' : hold(e.w, unit)
    $('.where').textContent = `Exercise ${g.i + 1} of ${list.length}`
    $('.show').innerHTML = drawn(e); level(0)
    if (e.leg) tell(`<h2>${esc(e.name)}</h2><p class="load"><b>No weights</b></p><p>${BODY[e.key].how}</p>`)
    else tell(`<h2>${esc(e.name)}</h2><p class="load"><b>${say(e.w)}</b>${e.w ? ' in each hand' : ''}</p><p>${MOVES[e.key].how}</p>${tip ? `<p>${tip}</p>` : m.name ? `<p class="like">${art(m.id)}<span>That's about ${m.name}.</span></p>` : ''}`)
    buttons(`<button class="main" data-p="go">${g.i || g.set ? 'Start this one' : 'Start'}</button>${g.set ? '' : '<button class="plain" data-p="pass">Leave it out today</button>'}${example ? '<button class="plain" data-p="skip">Skip to the end</button>' : ''}`)
    focus('[data-p=go]')
  }
  function go() {
    phase = 'go'; clock = -LEAD; count = 0; spoken = 0; paused = false; const e = now(); speak('ready')
    if (!$('.figure')) $('.show').innerHTML = drawn(e)
    tell(`<h2>${esc(e.name)}</h2><p class="soft">Set ${g.set + 1} of ${e.sets}${e.leg ? '' : `, ${say(e.w)}`}</p><p class="count" data-n aria-label="Repetitions"><span>Ready</span></p><p class="tens">${Array.from({ length: REPS }, () => `<i>${e.leg ? SHOE : art(match(e.w).id || 'apple')}</i>`).join('')}</p>`)
    going()
  }
  // While she lifts there are only the buttons that she may need at once. Finishing early is behind the pause.
  const going = () => { const e = now(); buttons(paused ? `<button class="main" data-p="pause">Carry on</button><button data-p="set">Finish this set</button>` : `<button data-p="pause">Pause</button>${e.w ? '<button data-p="heavy">Too heavy</button>' : ''}<button class="plain" data-p="hurt">My arm feels worse</button>${example ? '<button class="plain" data-p="skip">Skip to the end</button>' : ''}`) }
  // The set ends here, and the next one is a step lighter.
  function heavy() {
    const e = now(), was = e.w; e.w = g.lighter[e.key] = Math.max(0, +(e.w - less).toFixed(4)); if (count) g.done[e.key].push({ w: was, reps: count }), g.set++; stop()
    if (g.set >= e.sets) { g.i++; g.set = 0 }
    save(); level(0); if (g.i >= list.length) return over(); rest(0, { e, was })
  }
  function number(n) {
    count = n; const c = $('[data-n]'); if (!c) return
    c.innerHTML = `<span>${n}</span>`; box.querySelectorAll('.tens i').forEach((e, i) => e.classList.toggle('on', i < n)); level(n)
  }
  function finishSet(n) {
    const e = now(); if (n) g.done[e.key].push({ w: e.leg ? null : e.w, reps: n }); g.set++; stop()
    if (g.set >= e.sets) { g.i++; g.set = 0 }
    save(); level(0); if (g.i >= list.length) return over(); rest(n)
  }
  function rest(n, eased) {
    phase = 'rest'; clock = 0; paused = false; speak('rest'); const e = now()
    $('.where').textContent = g.set ? `Exercise ${g.i + 1} of ${list.length}` : `Next: ${e.name.toLowerCase()}`
    const tip = eased && eased.e === e ? hold(e.w, unit) : ''
    tell(`<h2>${eased ? `${say(eased.was)} was too heavy.` : 'Rest'}</h2><p class="count"><span data-left>${REST}</span></p><p>${eased && eased.e === e ? `Then ${e.name.toLowerCase()} again with ${say(e.w)}. ${tip}` : g.set ? `Then set ${g.set + 1} of ${e.sets}${e.leg ? '' : `, ${say(e.w)}`}.` : `Then ${e.name.toLowerCase()}${e.leg ? ' without weights' : ` with ${say(e.w)}`}.`}</p>`)
    buttons(`<button class="main" data-p="next">I'm ready</button>${n ? '<button class="plain" data-p="fewer">I did fewer than ' + n + '</button>' : ''}<button class="plain" data-p="hurt">My arm feels worse</button>${example ? '<button class="plain" data-p="skip">Skip to the end</button>' : ''}`)
    $('.show').innerHTML = drawn(e); focus('[data-p=next]')
  }
  const next = () => (g.set ? go() : ready())
  function fewer() {
    const e = g.set ? now() : list[g.i - 1], last = g.done[e.key].at(-1); if (!last) return
    last.reps = Math.max(0, last.reps - 1); save(); level(0)
    const b = $('[data-p=fewer]'); if (!last.reps) b.remove(); else b.textContent = `${last.reps} counted. Fewer?`
  }
  function hurt() {
    asking = true; paused = true; stop(); const e = phase === 'rest' && !g.set ? list[g.i - 1] : now(), arm = e.leg ? [...list.slice(0, g.i)].reverse().find(x => !x.leg) : e, legs = list.slice(g.i).some(x => x.leg), key = arm?.key || ''
    tell(`<h2>${e.leg ? 'Stop for a moment.' : 'Put the weights down.'}</h2><p>Does the arm feel heavier, tighter or more swollen than usual?</p><p>If you have a fever or your skin is hot and red, stop here and call a doctor today.</p>`)
    buttons(`${legs ? `<button class="main" data-p="legs" data-key="${key}">Only my legs today</button>` : ''}${e.leg ? '' : `<button class="${legs ? '' : 'main'}" data-p="drop" data-key="${key}">Leave out ${esc(e.name.toLowerCase())}</button>`}<button data-p="stop" data-key="${key}">End the workout</button><button class="plain" data-p="carry">Carry on</button>`)
    focus('.pbar .main')
  }
  // In the home trial the arm exercises stopped until the arm was better, and the rest of the session went on.
  function legsOnly(key) {
    asking = false; paused = false; if (key && !g.hurt.includes(key)) g.hurt.push(key); const e = now(); if (!e.leg) g.set = 0
    for (let i = list.length - 1; i >= g.i; i--) if (!list[i].leg) list.splice(i, 1)
    g.keys = list.map(e => e.key); total = list.reduce((n, x) => n + x.sets, 0) * REPS; save(); if (g.i >= list.length) over(); else ready()
  }
  // A bad knee or a tired shoulder is no reason to stop. This one is left out today, and nothing else changes.
  function pass() { g.i++; g.set = 0; save(); if (g.i >= list.length) over(); else ready() }
  function drop(key) { asking = false; if (!g.hurt.includes(key)) g.hurt.push(key); if (now()?.key === key) { g.i++; g.set = 0 } save(); if (g.i >= list.length) over(); else ready() }

  function finish() {
    phase = 'end'; stop(); const all = sets(); if (!all.length) { keep?.(null); return close(() => leave(g.hurt)) }
    speak('done'); const r = equals(all, unit), leg = all.filter(x => x.w === null).reduce((n, x) => n + x.reps, 0), n = r.times || leg
    box.classList.add('ended'); box.style.setProperty('--level', 1)
    $('.where').textContent = ''; $('[data-p=leave]').remove(); $('[data-p=sound]').remove()
    $('.stage').innerHTML = `<div class="sum"><h2 tabindex="-1">${r.times ? `${who ? esc(who) : 'You'} lifted ${r.name ? `the weight of ${r.name}` : 'both arms'} <b data-times>${n}</b> times.` : `${who ? `${esc(who)}'s` : 'Your'} legs did <b data-times>${n}</b> repetitions.`}</h2>${r.times && leg ? `<p>${who ? 'Her' : 'Your'} legs did ${leg} repetitions.</p>` : ''}</div><div class="wall" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i>${r.times ? art(r.id || 'apple') : SHOE}</i>`).join('')}</div>`; pile(n)
    buttons('<button class="main" data-p="close">Done</button>')
    const icons = [...box.querySelectorAll('.wall i')], still = matchMedia('(prefers-reduced-motion:reduce)').matches, t0 = performance.now(), long = still ? 1 : 2600; addEventListener('resize', piled = () => pile(n))
    const run = t => { const k = Math.min(1, (t - t0) / long), m = Math.round(n * (1 - (1 - k) ** 2)); $('[data-times]').textContent = m; for (let i = 0; i < m; i++) icons[i].classList.add('on'); if (k < 1 && box.isConnected) requestAnimationFrame(run); else focus('[data-p=close]') }
    requestAnimationFrame(run); keep?.(null)
    end({ start: g.start, end: new Date().toISOString(), done: g.done, hurt: g.hurt, lighter: g.lighter, legs: leg, equal: r })
  }
  // The pile gets the room under the sentence. Its pieces are as large as that room allows.
  let piled = null
  function pile(n) {
    const W = box.clientWidth, H = box.clientHeight, s = $('.sum').getBoundingClientRect(), b = $('.pbar').getBoundingClientRect(), low = b.top > H / 2, room = Math.max(60, H - s.bottom - 26 - (low ? H - b.top + 8 : 0)), side = 12
    let c = 1; while (c < n && ((n / c + 1.6) * .84 + .2) * (W - side * 2) / c > room) c++
    // Every piece falls into the lower one of two columns, so the pile gets an uneven top.
    const size = Math.min((W - side * 2) / c, 130), w = $('.wall'), tall = Array(c).fill(0); w.style.setProperty('--size', size + 'px'); w.style.bottom = low ? H - b.top + 6 + 'px' : 0; w.style.top = s.bottom + 4 + 'px'
    let seed = 7; const any = () => (seed = seed * 16807 % 2147483647) / 2147483647
    for (const i of w.children) { const p = Math.floor(any() * c), q = Math.floor(any() * c), k = tall[p] <= tall[q] ? p : q, low = Math.min(...tall), at = tall[k] - low > 1 ? tall.indexOf(low) : k; i.style.cssText = `--x:${at - c / 2};--y:${tall[at]++};--r:${(any() * 16 - 8).toFixed(1)}deg` }
  }
  // Only in the example: the rest of the workout is taken as done.
  function skip() { for (let i = 0; i < list.length; i++) { const e = list[i]; g.done[e.key] = Array.from({ length: e.sets }, () => ({ w: e.leg ? null : e.w, reps: REPS })) } g.i = list.length; finish() }
  // The phone's back button leaves the workout, and what was done is kept.
  const gone = () => close(phase === 'end' ? null : () => leave([]))
  history.pushState({ player: true }, ''); addEventListener('popstate', gone)
  function close(then) { removeEventListener('popstate', gone); if (piled) removeEventListener('resize', piled); if (history.state?.player) history.replaceState(null, ''); cancelAnimationFrame(raf); stop(); lock?.release?.().catch(() => {}); removeEventListener('keydown', keys); document.removeEventListener('visibilitychange', hide); under.forEach(e => { e.inert = false }); document.body.classList.remove('locked'); closed?.(); box.classList.add('gone'); setTimeout(() => box.remove(), 260); back?.isConnected && back.focus({ preventScroll: true }); then?.() }
  const focus = q => $(q)?.focus({ preventScroll: true })

  function step(dt) {
    if (paused || asking || phase === 'end') return
    clock += dt
    if (phase === 'go') {
      if (clock < 0) return
      const n = Math.floor(clock / REP), up = clock % REP > REP * .3
      if (n >= REPS) return finishSet(REPS)
      if ((now().low ? clock % REP > REP * .62 : up) && n + 1 > spoken) { spoken = n + 1; number(spoken); speak(String(spoken)) }
    } else if (phase === 'warm' || phase === 'cool') {
      const left = Math.max(0, Math.ceil((phase === 'warm' ? WARM : HOLD) - clock / 1000)), l = $('[data-left]'), t = mmss(left); if (l && l.textContent !== t) l.textContent = t
      if (!left) phase === 'warm' ? ready() : stretched()
    } else if (phase === 'rest') {
      const left = Math.max(0, Math.ceil(REST - clock / 1000)), l = $('[data-left]'); if (l && l.textContent !== String(left)) l.textContent = left
      if (!left) next()
    }
  }
  function draw() {
    const svg = $('.figure'); if (!svg || phase === 'end') return; if (phase === 'warm') return bodyPose(svg, 'walk', clock / 1300 % 1); if (phase === 'cool') return bodyPose(svg, STRETCHES[turn].key, (1 - Math.cos(clock / 1100)) / 2)
    const e = now(), key = e?.key; if (!key) return
    if (e.leg) return bodyPose(svg, key, asking || phase === 'rest' || clock < 0 ? 0 : (e.low ? dip : lift)(clock), Math.floor(Math.max(0, clock) / REP))
    pose(svg, key, asking ? 0 : phase === 'go' ? (clock < 0 ? 0 : lift(clock)) : phase === 'rest' ? 0 : lift(clock))
  }
  const loop = t => { const dt = prev ? Math.min(250, t - prev) : 0; prev = t; step(dt); draw(); if (phase !== 'end') raf = requestAnimationFrame(loop) }
  // A hidden page gets no frames. A set waits for her, and a rest goes on.
  let away = 0
  const hide = () => {
    prev = 0; if (document.hidden) { away = Date.now(); if (phase === 'go' && !paused) pause(); return }
    if ((phase === 'rest' || phase === 'warm') && away && !asking) clock += Date.now() - away; awake()
  }
  function pause() { paused = !paused; if (paused) stop(); going(); focus('[data-p=pause]') }
  const awake = () => navigator.wakeLock?.request('screen').then(l => { lock = l }).catch(() => {})
  const does = {
    go, set: () => finishSet(count), heavy, warm: () => ready(), stretched, cooled: () => finish(), legs: b => legsOnly(b.dataset.key), next, fewer, pause, hurt, pass, skip, leave: () => close(() => leave([])), close: () => close(),
    carry: () => { asking = false; paused = false; next() }, drop: b => drop(b.dataset.key), stop: b => { asking = false; const k = b.dataset.key; if (k && !g.hurt.includes(k)) g.hurt.push(k); g.i = list.length; finish() },
    sound: () => { setSound(!sound()); soundLabel() },
  }
  box.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) { wake(); does[b.dataset.p](b) } })
  const keys = e => { if (e.key === 'Escape') { if (phase === 'end') close(); else close(leave) } }
  addEventListener('keydown', keys); document.addEventListener('visibilitychange', hide)
  awake(); g.i || g.set || !warm ? ready() : warmup(); raf = requestAnimationFrame(loop)
  return { close: () => close() }
}
