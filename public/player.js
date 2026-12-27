// The workout itself. One exercise at a time: the figure sets the pace, the voice counts, and the page fills up with every repetition.
import { figure, pose, lift, MOVES, REP } from './figure.js'
import { art, equals, hold } from './things.js'
import { speak, stop, wake, sound, setSound } from './voice.js'

const REST = 60, LEAD = 3000, REPS = 10
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)

/* list: [{ key, name, w, sets }], who: 'Ruth' or '', say: weight => text, end: result => void, leave: () => void, saved: an unfinished workout */
export function play({ list, unit, who, say, end, leave, saved, keep, example, closed }) {
  const box = document.createElement('div'), back = document.activeElement
  box.className = 'player'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Workout')
  document.body.append(box); document.body.classList.add('locked'); const under = [...document.body.children].filter(e => e !== box && e.tagName !== 'SCRIPT'); under.forEach(e => { e.inert = true })
  const total = list.reduce((n, e) => n + e.sets, 0) * REPS
  let g = saved || { i: 0, set: 0, start: new Date().toISOString(), done: Object.fromEntries(list.map(e => [e.key, []])), hurt: [] }
  let phase = 'ready', clock = 0, count = 0, spoken = 0, paused = false, prev = 0, raf = 0, lock = null, asking = false
  const $ = q => box.querySelector(q), now = () => list[g.i], sets = () => list.flatMap(e => g.done[e.key].map(x => ({ ...x, key: e.key })))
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

  function ready() {
    phase = 'ready'; clock = 0; count = 0; paused = false; const e = now(), m = match(e.w), tip = hold(e.w, unit)
    $('.where').textContent = `Exercise ${g.i + 1} of ${list.length}`
    $('.show').innerHTML = figure(e.key); level(0)
    tell(`<h2>${esc(e.name)}</h2><p class="load"><b>${say(e.w)}</b>${e.w ? ' in each hand' : ''}</p><p>${MOVES[e.key].how}</p>${tip ? `<p>${tip}</p>` : m.name ? `<p class="like">${art(m.id)}<span>That's about ${m.name}.</span></p>` : ''}`)
    buttons(`<button class="main" data-p="go">${g.i || g.set ? 'Start this one' : 'Start'}</button>${example ? '<button class="plain" data-p="skip">Skip to the end</button>' : ''}`)
    focus('[data-p=go]')
  }
  function go() {
    phase = 'go'; clock = -LEAD; count = 0; spoken = 0; paused = false; const e = now(); speak('ready')
    if (!$('.figure')) $('.show').innerHTML = figure(e.key)
    tell(`<h2>${esc(e.name)}</h2><p class="soft">Set ${g.set + 1} of ${e.sets}, ${say(e.w)}</p><p class="count" data-n aria-label="Repetitions"><span>Ready</span></p><p class="tens">${Array.from({ length: REPS }, () => `<i>${art(match(e.w).id || 'apple')}</i>`).join('')}</p>`)
    buttons(`<button data-p="pause">Pause</button><button data-p="set">Finish this set</button><button class="plain" data-p="hurt">My arm feels worse</button>${example ? '<button class="plain" data-p="skip">Skip to the end</button>' : ''}`)
  }
  function number(n) {
    count = n; const c = $('[data-n]'); if (!c) return
    c.innerHTML = `<span>${n}</span>`; box.querySelectorAll('.tens i').forEach((e, i) => e.classList.toggle('on', i < n)); level(n)
  }
  function finishSet(n) {
    const e = now(); if (n) g.done[e.key].push({ w: e.w, reps: n }); g.set++; stop()
    if (g.set >= e.sets) { g.i++; g.set = 0 }
    save(); level(0); if (g.i >= list.length) return finish(); rest(n)
  }
  function rest(n) {
    phase = 'rest'; clock = 0; paused = false; speak('rest'); const e = now()
    $('.where').textContent = g.set ? `Exercise ${g.i + 1} of ${list.length}` : `Next: ${e.name.toLowerCase()}`
    tell(`<h2>Rest</h2><p class="count"><span data-left>${REST}</span></p><p>${g.set ? `Then set ${g.set + 1} of ${e.sets}, ${say(e.w)}.` : `Then ${e.name.toLowerCase()} with ${say(e.w)}.`}</p>`)
    buttons(`<button class="main" data-p="next">I'm ready</button>${n ? '<button class="plain" data-p="fewer">I did fewer than ' + n + '</button>' : ''}<button class="plain" data-p="hurt">My arm feels worse</button>${example ? '<button class="plain" data-p="skip">Skip to the end</button>' : ''}`)
    $('.show').innerHTML = figure(e.key); focus('[data-p=next]')
  }
  const next = () => (g.set ? go() : ready())
  function fewer() {
    const e = g.set ? now() : list[g.i - 1], last = g.done[e.key].at(-1); if (!last) return
    last.reps = Math.max(0, last.reps - 1); save(); level(0)
    const b = $('[data-p=fewer]'); if (!last.reps) b.remove(); else b.textContent = `${last.reps} counted. Fewer?`
  }
  function hurt() {
    asking = true; paused = true; stop(); const e = phase === 'rest' && !g.set ? list[g.i - 1] : now()
    tell(`<h2>Put the weights down.</h2><p>Does the arm feel heavier, tighter or more swollen than usual?</p><p>If you have a fever or your skin is hot and red, stop here and call a doctor today.</p>`)
    buttons(`<button class="main" data-p="drop" data-key="${e.key}">Leave out ${esc(e.name.toLowerCase())}</button><button data-p="stop" data-key="${e.key}">End the workout</button><button class="plain" data-p="carry">Carry on</button>`)
    focus('[data-p=drop]')
  }
  function drop(key) { asking = false; if (!g.hurt.includes(key)) g.hurt.push(key); if (now()?.key === key) { g.i++; g.set = 0 } save(); if (g.i >= list.length) finish(); else ready() }

  function finish() {
    phase = 'end'; stop(); const all = sets(); if (!all.length) { keep?.(null); return close(() => leave(g.hurt)) }
    speak('done'); const r = equals(all, unit), n = r.times
    box.classList.add('ended'); box.style.setProperty('--level', 1)
    $('.where').textContent = ''; $('[data-p=leave]').remove(); $('[data-p=sound]').remove()
    $('.stage').innerHTML = `<div class="sum"><p>${who ? `${esc(who)} lifted` : 'You lifted'}${r.name ? ' the weight of' : ' both arms'}</p>${r.name ? `<h2 tabindex="-1">${r.name}</h2>` : ''}<p class="times"><b data-times>0</b> times</p></div><div class="wall" aria-hidden="true">${Array.from({ length: n }, () => `<i>${art(r.id || 'apple')}</i>`).join('')}</div>`
    buttons('<button class="main" data-p="close">Done</button>')
    const icons = [...box.querySelectorAll('.wall i')], still = matchMedia('(prefers-reduced-motion:reduce)').matches, t0 = performance.now(), long = still ? 1 : 2200
    const run = t => { const k = Math.min(1, (t - t0) / long), m = Math.round(n * (1 - (1 - k) ** 2)); $('[data-times]').textContent = m; for (let i = 0; i < m; i++) icons[i].classList.add('on'); if (k < 1 && box.isConnected) requestAnimationFrame(run); else focus('[data-p=close]') }
    requestAnimationFrame(run); keep?.(null)
    end({ start: g.start, end: new Date().toISOString(), done: g.done, hurt: g.hurt, equal: r })
  }
  // Only in the example: the rest of the workout is taken as done.
  function skip() { for (let i = 0; i < list.length; i++) { const e = list[i]; g.done[e.key] = Array.from({ length: e.sets }, () => ({ w: e.w, reps: REPS })) } g.i = list.length; finish() }
  // The phone's back button leaves the workout, and what was done is kept.
  const gone = () => close(phase === 'end' ? null : () => leave([]))
  history.pushState({ player: true }, ''); addEventListener('popstate', gone)
  function close(then) { removeEventListener('popstate', gone); if (history.state?.player) history.replaceState(null, ''); cancelAnimationFrame(raf); stop(); lock?.release?.().catch(() => {}); removeEventListener('keydown', keys); document.removeEventListener('visibilitychange', hide); under.forEach(e => { e.inert = false }); document.body.classList.remove('locked'); closed?.(); box.classList.add('gone'); setTimeout(() => box.remove(), 260); back?.isConnected && back.focus({ preventScroll: true }); then?.() }
  const focus = q => $(q)?.focus({ preventScroll: true })

  function step(dt) {
    if (paused || asking || phase === 'end') return
    clock += dt
    if (phase === 'go') {
      if (clock < 0) return
      const n = Math.floor(clock / REP), up = clock % REP > REP * .3
      if (n >= REPS) return finishSet(REPS)
      if (up && n + 1 > spoken) { spoken = n + 1; number(spoken); speak(String(spoken)) }
    } else if (phase === 'rest') {
      const left = Math.max(0, Math.ceil(REST - clock / 1000)), l = $('[data-left]'); if (l && l.textContent !== String(left)) l.textContent = left
      if (!left) next()
    }
  }
  function draw() {
    const svg = $('.figure'), key = svg && now()?.key; if (!svg || !key) return
    pose(svg, key, phase === 'go' ? (clock < 0 ? 0 : lift(clock)) : phase === 'rest' ? 0 : lift(clock))
  }
  const loop = t => { const dt = prev ? Math.min(250, t - prev) : 0; prev = t; step(dt); draw(); if (phase !== 'end') raf = requestAnimationFrame(loop) }
  // A hidden page gets no frames. A set waits for her, and a rest goes on.
  let away = 0
  const hide = () => {
    prev = 0; if (document.hidden) { away = Date.now(); if (phase === 'go' && !paused) pause(); return }
    if (phase === 'rest' && away && !asking) clock += Date.now() - away; awake()
  }
  function pause() { paused = !paused; const b = $('[data-p=pause]'); if (b) b.textContent = paused ? 'Carry on' : 'Pause'; if (paused) stop() }
  const awake = () => navigator.wakeLock?.request('screen').then(l => { lock = l }).catch(() => {})
  const does = {
    go, set: () => finishSet(count), next, fewer, pause, hurt, skip, leave: () => close(() => leave([])), close: () => close(),
    carry: () => { asking = false; paused = false; next() }, drop: b => drop(b.dataset.key), stop: b => { asking = false; const k = b.dataset.key; if (!g.hurt.includes(k)) g.hurt.push(k); g.i = list.length; finish() },
    sound: () => { setSound(!sound()); soundLabel() },
  }
  box.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) { wake(); does[b.dataset.p](b) } })
  const keys = e => { if (e.key === 'Escape') { if (phase === 'end') close(); else close(leave) } }
  addEventListener('keydown', keys); document.addEventListener('visibilitychange', hide)
  awake(); ready(); raf = requestAnimationFrame(loop)
  return { close: () => close() }
}
