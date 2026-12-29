import { EXERCISES, LEGS, UNITS, DAY, decide, afterBreak, weeksOff, lastSession, nextDay, fresh, toKg, fromKg, setsFor, best, days, armChange, opened, lighten, rebuild, canLift, capped, readLimit } from './rules.js'
import { fromCopy, good, MOST } from './copy.js'
import { SCENE, scene } from './scenes.js'
import { ruth, session } from './sample.js'
import { THINGS, art, perArm, equals } from './things.js'
import { figure, pose, lift, REP } from './figure.js'
import { play } from './player.js'
import { moment } from './moment.js'

const $ = q => document.querySelector(q), main = $('#main')
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
let me = null       // who is connected to Hevy
let s = null        // the plan: weights, answers and settings
let made = []       // made-up workouts, for Ruth and for the test mode
let real = []       // workouts from Hevy
let sizes = []      // arm sizes from Hevy
let ui = {}, setup = null, trouble = '', busy = false

const isRuth = () => s.mode === 'ruth', isMe = () => s.mode === 'me', all = (p = s) => (p.mode === 'me' ? [...real, ...(p.kept || []).filter(k => !inHevy(k))] : made)
// A finished workout is kept here until Hevy has it, so it is never lost and always counts.
const inHevy = k => real.some(x => Math.abs(new Date(x.start) - new Date(k.start)) < 1500)
const now = () => Date.now() + (s?.ahead || 0) * DAY, iso = (t = now()) => new Date(t).toISOString()
const you = (a, b) => (isRuth() ? b : a), Cap = t => t[0].toUpperCase() + t.slice(1)
const W = (w, u = s.unit) => (w ? `${+w.toFixed(2)} ${u}` : 'no weight')
const small = () => (s.unit === 'lb' ? 'half a pound' : `${W(s.step)}`)
const weekday = d => new Date(d).toLocaleDateString('en-GB', { weekday: 'long' }), date = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
const names = l => l.join(', ').replace(/, ([^,]*)$/, ' and $1')
const on = () => opened(s, all()).filter(e => s.plan[e.key] && !s.plan[e.key].skip), legs = () => opened(s, all()).filter(e => !s.plan[e.key])

/* ---------- Hevy ---------- */
// Everything goes through one queue, because each Hevy refresh token works only once.
let line = Promise.resolve()
const lock = f => (navigator.locks ? navigator.locks.request('armwise', f) : f())
function api(path, data) {
  const go = () => lock(async () => {
    let r
    try { r = await fetch('/api/' + path, data ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-armwise': '1' }, body: JSON.stringify(data) } : {}) } catch { throw Error('You seem to be offline.') }
    noted(r.headers.get('X-Hevy-Calls')); const j = await r.json().catch(() => ({}))
    if (!r.ok) { const e = Error(j.error || 'Something went wrong.'); e.code = j.code; throw e }
    return j
  })
  return (line = line.then(go, go))
}
// The judges' page shows what Hevy answered in this visit.
function noted(h) { try { if (h) sessionStorage.setItem('armwise:calls', JSON.stringify([...JSON.parse(sessionStorage.getItem('armwise:calls') || '[]'), ...JSON.parse(h).map(c => [Date.now(), ...c])].slice(-60))) } catch {} }
const items = n => { const at = Date.now() + (n.ahead || 0) * DAY; return opened(n, all(n)).map(e => { const p = n.plan[e.key]; return { id: e.id, kg: p ? toKg(p.w, n.unit) : null, free: !p, sets: setsFor(n, at), skip: !!p?.skip, add: !!n.sent && !n.sent.includes(e.id) } }) }
async function toHevy(n) {
  if (n.mode === 'ruth') return n
  const now = items(n)
  const out = [...n.exercises, ...(n.legs || [])].filter(e => n.off?.includes(e.key) && n.sent?.includes(e.id)).map(e => ({ id: e.id, gone: true, sets: 1 }))
  const r = await api('plan', { routine: n.routine || null, items: [...now, ...out], limit: n.limit ? { w: n.limit, unit: n.unit } : null })
  return { ...n, routine: r.routine, missing: r.missing, sent: [...new Set([...(n.sent || []), ...now.map(i => i.id)])].filter(id => !out.some(o => o.id === id)) }
}
function failed(e) {
  trouble = e.message
  if (e.code === 'missing') { s = { ...s, routine: null, sent: undefined }; keep(); trouble = 'The Armwise routine is no longer in Hevy. Press the button again to make a new one.' }
  if (e.code === 'signed-out') { me = { connected: false }; hint(null) }
  ui.again = e.code === 'permission' || e.code === 'signed-out'
}
async function refresh() {
  if (!isMe()) return
  try {
    real = (await api('workouts?since=' + encodeURIComponent(s.started))).workouts; trouble = ''
    const left = (s.kept || []).filter(k => !inHevy(k)); if (left.length !== (s.kept || []).length) { s = { ...s, kept: left }; keep() }
    for (const k of left) if (!k.refused && !k.busy) try { await sendWorkout(k, true); real = [...real, k] } catch {}
  } catch (e) { failed(e) }
}
const loadSizes = async () => { try { sizes = (await api('arm')).sizes.sort((a, b) => a.date.localeCompare(b.date)) } catch (e) { failed(e) } }

/* ---------- Keeping the plan in this browser ---------- */
const store = () => 'armwise2:' + me.id
const hint = m => { try { m ? localStorage.setItem('armwise:me', JSON.stringify({ id: m.id, name: m.name })) : localStorage.removeItem('armwise:me') } catch {} }
const hinted = () => { try { return JSON.parse(localStorage.getItem('armwise:me')) } catch { return null } }
function keep() {
  if (!me?.id || !s || isRuth()) return
  try { localStorage.setItem(store(), JSON.stringify({ ...s, made: isMe() ? undefined : made.slice(-40) })) } catch { trouble = 'This browser does not let Armwise save your answers. Private windows do this.' }
}
function load() { try { const x = JSON.parse(localStorage.getItem(store())); return good(x) ? x : null } catch { return null } }

/* ---------- What happens ---------- */
// The page answers at once. If Hevy refuses, the old weights come back and the page says so.
async function change(n, last) {
  if (busy) return
  const old = s; trouble = ''; ui.pick = null; ui.after = null; const { undo, ...before } = structuredClone(s)
  s = { ...n, last: { ...last, at: iso() }, undo: before }; busy = !isRuth(); draw(); $('.said')?.focus({ preventScroll: true }); reveal()
  if (!busy) return
  try { s = await toHevy(s); keep() } catch (e) { s = old; failed(e); trouble += ' The weights were not changed.' }
  busy = false; draw()
  if (last.kind || last.back) note(last.back ? null : last)
}
// Only if she agreed: her answer is written on the workout it belongs to, in Hevy.
async function note(last) {
  if (!isMe() || !s.note || !s.saved || trouble) return
  try { await api('note', { id: s.saved, answer: last?.kind || null, suspects: last?.suspects || [] }) } catch (e) { failed(e); trouble = 'Your answer is not on the workout in Hevy yet. It is safe in this browser.'; draw() }
}
function answer(kind, suspects = []) {
  const r = decide(s, all(), kind, suspects, now()), changed = r.changes.filter(c => c.to !== c.from || c.skip !== c.wasSkip)
  const up = changed.filter(c => c.to > c.from || (c.wasSkip && !c.skip)), down = changed.filter(c => !up.includes(c)), which = l => (l.length < r.changes.length ? `${Cap(names(l.map(c => c.name.toLowerCase())))} ${l.length > 1 ? 'get' : 'gets'}` : you('Your next workout gets', "Ruth's next workout gets"))
  const said = up.length ? `${which(up)} ${small()} heavier.` : down.length ? `${which(down)} lighter.` : 'The weights stay the same.'
  change(r.state, { said, kind, suspects, changes: r.changes })
}
function undo() { const o = s.undo; if (o) change({ ...o, routine: s.routine }, { said: 'The old weights are back.', back: true, changes: [] }).then(() => { s.undo = null; keep(); draw() }) }
function rest(lighter) {
  if (!lighter) { s = { ...s, rested: iso(), last: null }; keep(); return draw() }
  const r = afterBreak(s, all(), now()); change(r.state, { said: `${you('Your', "Ruth's")} next workout is lighter.`, changes: r.changes })
}

/* The workout */
const half = () => (isRuth() ? 'armwise:half' : 'armwise:half:' + me.id)
const unfinished = () => { try { const x = JSON.parse(sessionStorage.getItem(half()) || localStorage.getItem(half())); return x && days(x.start, Date.now()) < .25 && x.plan === planKey(x.only) ? x : null } catch { return null } }
const program = only => opened(s, all()).filter(e => (s.plan[e.key] ? !only && !s.plan[e.key].skip : true))
const planKey = only => program(only).map(e => e.key + (s.plan[e.key]?.w ?? '')).join()
function start(only = false) {
  if (busy) return
  const had = unfinished(); if (had && !only) only = !!had.only
  const sets = setsFor(s, now()), list = program(only).map(e => ({ key: e.key, name: e.name, w: s.plan[e.key]?.w ?? null, leg: !s.plan[e.key], sets })); if (!list.length) return
  const box = isRuth() ? sessionStorage : localStorage
  play({
    list, unit: s.unit, step: s.step, warm: true, who: isRuth() ? 'Ruth' : '', say: w => W(w), example: !isMe(), saved: had && !!had.only === only ? had : null,
    keep: g => { try { g ? box.setItem(half(), JSON.stringify({ ...g, only, plan: planKey(only) })) : box.removeItem(half()) } catch {} },
    leave: hurt => { if (hurt?.length) { s = { ...s, last: null, undo: null }; ui.after = null; ui.pick = hurt.filter(k => !s.plan[k].skip) } draw() }, end: done, closed: () => { if (page() !== 'today') location.hash = '#today'; else reveal() },
  })
}
async function done(r) {
  const items = Object.fromEntries(Object.entries(r.done).filter(([, l]) => l.length))
  ui.after = { ...r, done: items, state: isMe() ? 'saving' : 'local' }; s = { ...s, last: null, undo: null }; ui.pick = r.hurt.length ? r.hurt.filter(k => !s.plan[k].skip) : null
  const x = session({ ...s, exercises: s.exercises.filter(e => items[e.key]) }, isMe() ? new Date(r.start) : now(), items), light = Object.keys(r.lighter)
  if (light.length) s = lighten(s, r.lighter, isMe() ? r.end : now())
  if (isMe()) s.kept = [...(s.kept || []), { ...x, made: undefined, end: r.end }]; else made = [...made, x]
  keep(); draw(); if (isMe()) await saveWorkout()
  if (light.length && !isRuth()) try { s = await toHevy(s); keep() } catch (e) { failed(e); draw() }
}
async function sendWorkout(k, again) {
  k.busy = true
  try { const r = await api('workout', { start: k.start, end: k.end, again, items: Object.entries(k.ex).map(([id, sets]) => ({ id, sets: sets.map(x => ({ kg: x.kg, reps: x.reps })) })) }); s.saved = k.ex && s.exercises.some(e => k.ex[e.id]) ? r.id : s.saved; keep() }
  catch (e) { if (e.code === 'permission') { k.refused = true; k.busy = false; keep() } throw e } finally { k.busy = false }
}
async function saveWorkout(again = false) {
  const a = ui.after; if (!a) return; a.state = 'saving'; draw()
  const k = (isMe() && s.kept?.find(k => k.start === new Date(a.start).toISOString())) || { start: a.start, end: a.end, ex: Object.fromEntries([...s.exercises, ...(s.legs || [])].filter(e => a.done[e.key]).map(e => [e.id, a.done[e.key].map(x => ({ kg: x.w === null ? null : toKg(x.w, s.unit), reps: x.reps }))])) }
  try { await sendWorkout(k, again); a.state = 'saved'; if (isMe()) await refresh() }
  catch (e) { a.state = 'failed'; a.why = e.message; a.code = e.code }
  draw()
}
// Only for Ruth and in the test mode: time passes, and the workouts in between are made up.
function pass(kind) {
  const t = now()
  if (kind === 'day') s = { ...s, ahead: (s.ahead || 0) + 1.01 }
  if (kind === 'week') { const x = session(s, t + 2 * DAY); made = [...made, x]; s = { ...s, ahead: (s.ahead || 0) + 6, checks: [...s.checks, { at: iso(t + 3 * DAY), answer: 'calm', suspects: [], session: x.id }] } }
  if (kind === 'weeks') s = { ...s, ahead: (s.ahead || 0) + 15 }
  s = { ...s, last: null, undo: null }; ui.after = null; keep(); draw(); reveal()
}

/* ---------- The card: one thing at a time ---------- */
const button = (act, text, cls = '') => `<button class="${cls}" data-do="${act}" ${busy ? 'disabled' : ''}>${text}</button>`
const connect = text => `<a class="button main" href="/api/login">${text}</a>`
function weights(changes) {
  const list = s.slow ? s.exercises.filter(e => on().includes(e) || s.plan[e.key].skip) : s.exercises.filter(e => !s.off?.includes(e.key)), same = list.every(e => s.plan[e.key].w === s.plan[list[0].key].w && !s.plan[e.key].skip), c = Object.fromEntries((changes || []).map(c => [c.key, c]))
  if (same) { const first = c[list[0].key], old = first && first.from !== first.to && list.every(e => c[e.key]?.from === first.from) ? first.from : null; return `<p class="big">${old !== null ? `<s>${W(old)}</s>` : ''}<b class="${old !== null ? 'new' : ''}">${W(s.plan[list[0].key].w)}</b></p><p class="soft">${Cap(names(list.map(e => e.name.toLowerCase())))}, ${setsFor(s, now())} sets of 10 each</p>` }
  return `<table class="plan"><tbody>${list.map(e => { const p = s.plan[e.key], x = c[e.key], moved = x && (x.from !== x.to || x.skip !== x.wasSkip); return `<tr><td>${e.name}</td><td>${moved && x.from !== x.to ? `<s>${W(x.from)}</s>` : ''}<b class="${moved ? 'new' : ''}">${p.skip ? 'left out' : W(p.w)}</b></td></tr>` }).join('')}</tbody></table><p class="soft">${setsFor(s, now())} sets of 10 each</p>`
}
const minutes = () => Math.round(((on().length + legs().length) * setsFor(s, now()) * (REP * 10 / 1000 + 63) / 60 + 13) / 5) * 5
const below = () => { const l = legs(); return l.length ? `<p class="soft">Then, without weights: ${names(l.map(e => e.name.toLowerCase()))}</p>` : '' }
function card() {
  const last = lastSession(s, all()), asked = s.checks.at(-1), off = weeksOff(s, all(), now()), open = s.open ? days(s.open, now()) : 0, hers = you('your', "Ruth's"), a = ui.after
  const bad = trouble ? `<p class="alert" role="alert">${esc(trouble)}${ui.again ? ' <a href="/api/login">Connect Hevy</a>' : ''}</p>` : ''
  const fever = button('stop', you('I have a fever or hot, red skin', 'What if she gets a fever or hot, red skin?'), 'plain')
  if (s.stopped) return `<div class="halt"><h2>Stop training and call a doctor today.</h2><p>A fever or hot, red skin can mean cellulitis, an infection that needs antibiotics. <a href="https://www.nhs.uk/conditions/lymphoedema/" target="_blank" rel="noopener">Read about it at the NHS</a>.</p><div class="row">${button('cleared', 'A doctor said I can train again')}</div></div>`
  const call = open >= 7 ? `<p class="alert">The arm has been worse since ${date(s.open)}. Please call ${you('your', 'the')} lymphedema therapist.</p>` : ''
  if (ui.pick) return bad + `<h2>Which exercise might have done it?</h2><p>It gets lighter next time. The others stay the same.</p><div class="row chips">${on().filter(e => !s.slow || all().some(x => x.ex[e.id]?.length)).map(e => `<button data-pick="${e.key}" aria-pressed="${ui.pick.includes(e.key)}">${e.name}</button>`).join('')}</div><div class="row">${button('worse', ui.pick.length ? 'Make it lighter' : "I can't tell, make all lighter", 'main')}${button('back', 'Back', 'plain')}</div>`
  if (a) {
    const t = a.equal, sum = t.name ? `${you('You', 'Ruth')} lifted the weight of ${t.name} ${t.times} times.` : 'The workout is done.', lifts = s.exercises.some(e => a.done[e.key]), light = s.exercises.filter(e => a.lighter?.[e.key] !== undefined)
    const how = { saving: 'Saving it in Hevy.', saved: 'It is saved in Hevy.', failed: a.code === 'permission' ? `Armwise is not allowed to save workouts in your Hevy, so it is kept ${isMe() ? 'in this browser and counts for your plan' : 'only here'}.` : `It is not in Hevy yet. ${esc(a.why)}${isMe() ? ' Armwise keeps it and tries again.' : ''}`, local: '' }[a.state]
    return bad + `<h2 class="said" tabindex="-1">${sum}</h2><p class="${a.state === 'failed' && a.code !== 'permission' ? 'alert' : ''}">${how}${isMe() && lifts && (a.state !== 'failed' || a.code === 'permission') ? ' An arm can take a day to react. Come back tomorrow and say how it feels.' : ''}</p>${light.length ? `<p>Next time: ${names(light.map(e => `${e.name.toLowerCase()} with ${W(s.plan[e.key].w)}`))}.</p>` : ''}<div class="row">${a.state !== 'failed' || a.code === 'permission' ? '' : a.code === 'signed-out' ? connect('Connect Hevy') : button('resave', 'Save it again', 'main')}${isMe() ? (lifts ? button('sooner', 'Answer now', 'plain') : button('sooner', 'Done', 'main')) : button('day', 'Go to the next day', 'main')}${s.mode === 'try' && a.state === 'local' ? button('resave', 'Save it in my Hevy too') : ''}</div>`
  }
  if (s.last) {
    const newest = isRuth() && s.last.kind === 'calm' ? reached().at(-1) : null, lift1 = newest && !s.home[newest.id] ? newest : null
    const why = [...new Set((s.last.changes || []).map(c => c.why).filter(Boolean))], saved = isRuth() ? '' : `<span class="save ${busy ? '' : 'ok'}">${busy ? 'Saving in Hevy' : 'Saved in Hevy'}</span>`
    const miss = s.missing?.length ? `<p class="alert">${names(s.exercises.filter(e => s.missing.includes(e.id)).map(e => e.name))} is no longer in your Hevy routine, so it was left out.</p>` : ''
    return bad + call + `<h2 class="said" tabindex="-1">${esc(s.last.said)}</h2>${weights(s.last.changes)}${why.length === 1 ? `<p class="soft">${why[0]}</p>` : ''}${miss}<div class="row">${isMe() ? button('fine', 'Good', 'main') : lift1 ? `<button class="main" data-home="${lift1.id}">She lifts ${label(lift1)} at home</button>${button('week', 'Go to the next week')}` : button('week', 'Go to the next week', 'main')}${s.undo ? button('undo', 'Undo') : ''}${saved}</div>`
  }
  if (off) return bad + `<h2>${you('You last trained', 'Ruth last trained')} ${Math.floor(days(last ? last.start : s.started, now()))} days ago.</h2><p>Do you want to start ${W(s.step * off)} lighter?</p><div class="row">${button('lighter', 'Start lighter', 'main')}${button('same', 'Keep the weights')}</div>`
  if (last && (!asked || new Date(last.start) > new Date(asked.at)) && (!isMe() || ui.sooner || days(last.start, now()) > .5)) return bad + call + `<h2>How has ${hers} arm been since the last workout?</h2><p>Worse means heavier, tighter, more swollen or more painful than usual.</p><div class="row two">${button('calm', 'Same as usual', 'main')}${button('pick', 'Worse')}</div><div class="row more">${fever}</div>`
  if (last && isMe() && (!asked || new Date(last.start) > new Date(asked.at))) return bad + `<h2>Workout done.</h2><p>An arm can take a day to react. Come back tomorrow and say how it feels.</p><div class="row">${button('sooner', 'Answer now')}</div>`
  if (s.open && !ui.go) return bad + call + `<h2>Is ${hers} arm back to usual?</h2><div class="row two">${button('calm', 'Yes', 'main')}${button('pick', 'No')}</div><div class="row more">${legs().length ? button('legs', you('Train only my legs', 'Train only her legs'), 'plain') : ''}${button('go', 'Do the lighter workout', 'plain')}${fever}</div>`
  const day = nextDay(s, all(), now()), later = isMe() && day > new Date(now()), half = unfinished()
  const more = isMe() ? `${button('pick', 'My arm feels worse', 'plain')}${fever}<a class="plain" href="https://hevy.com/routines" target="_blank" rel="noopener">Open it in Hevy</a>` : `<details><summary>What if something goes wrong?</summary><div class="row">${button('weeks', you('Skip two weeks', 'She takes two weeks off'), 'plain')}${fever}</div></details>`
  if (later && !half) return bad + `<h2>Next workout: ${weekday(day)}</h2>${weights()}<div class="row">${button('start', 'Do it today instead')}</div><div class="row more">${more}</div>`
  return bad + `<h2>${you("Today's workout", "Ruth's workout for today")}</h2>${weights()}${below()}<div class="row">${button('start', half ? 'Carry on with the workout' : 'Start the workout', 'main')}<span class="soft">about ${minutes()} minutes</span></div><div class="row more">${more}</div>`
}

/* What the weight means at home */
const shelfList = () => [...THINGS.filter(t => !t.rare), ...(s.own ? [s.own] : [])].sort((a, b) => perArm(a, s.unit) - perArm(b, s.unit))
const label = t => (t.id === 'child' && isRuth() ? 'her granddaughter' : t.name)
const reached = () => { const b = best(s); return shelfList().filter(t => perArm(t, s.unit) <= b + 1e-6) }
// Every thing on the shelf gets an answer: yes, shared between both arms, or the week in which she gets there.
const around = at => { const d = days(now(), at), x = new Date(at), n = x.getDate(); return d > 330 ? 'In over a year' : d > 45 ? `In ${n < 11 ? 'early' : n < 21 ? 'the middle of' : 'late'} ${x.toLocaleDateString('en-GB', { month: 'long' })}` : `About ${date(at)}` }
const low = t => t[0].toLowerCase() + t.slice(1)
// She has trained and has not said yet how the arm is.
const waits = () => { const l = lastSession(s, all()), a = s.checks.at(-1); return !!l && (!a || new Date(l.start) > new Date(a.at)) }
function verdict(t) {
  const c = canLift(s, perArm(t, s.unit), now()); if (!c) return ''
  if (c.how === 'yes') return 'Yes'
  if (c.how === 'limit') return `Above ${you('your', 'her')} limit`
  const soon = waits() ? `After ${you('your', 'her')} answer` : 'After the next workout'
  if (c.how === 'next') return soon
  if (c.how === 'both' && !t.two) return t.split || (t.id ? 'With both hands' : 'With both arms')
  if (t.id) return around(c.at)
  const h = canLift(s, t.w / 2, now()); if (h.how === 'limit') return `Above ${you('your', 'her')} limit`; const at = h.how === 'next' ? soon : around(h.at); return `With both arms, ${low(at)}`
}
const filled = w => Math.round(Math.min(1, best(s) / w) * 100) + '%'
// Any weight can be typed in, because food and parcels have theirs printed on them.
const asked = () => { const w = parseFloat(String(ui.ask || '').replace(',', '.')); return w > 0 && w <= 300 ? { w } : null }
function shelf() {
  const b = best(s), list = shelfList(), got = reached(), top = got.at(-1), next = list[got.length], idle = s.open || s.stopped, q = asked()
  const dates = list.some(t => /\d|^In (early|the|late|over)/.test(verdict(t)))
  return `<h2>What ${you('you', 'Ruth')} can lift today</h2><p class="soft">${idle ? 'Armwise answers this again when the arm is back to usual.' : b ? `${you('Your', 'Her')} arm has been fine with ${W(b)} in each hand.` : waits() ? 'Armwise knows this when you have said how your arm feels.' : 'Armwise knows this after your first workout.'}</p><ul class="things">${list.map(t => {
    const w = perArm(t, s.unit), has = w <= b + 1e-6, home = s.home[t.id], says = home ? 'Lifted at home' : verdict(t)
    return `<li class="${has ? 'has' : ''} ${t === next ? 'next' : ''}" data-thing="${t.id}"><span class="pic" style="--k:${filled(w)}">${art(t.id)}</span><b>${esc(Cap(label(t)))}</b><span class="soft">${+(w * (t.two ? 2 : 1)).toFixed(2)} ${s.unit}</span>${says ? `<span class="says">${says}</span>` : ''}${s.goal === t.id ? '<span class="goal">Goal</span>' : ''}${has && !home && !idle ? `<button class="${t === top ? 'tiny' : 'plain'}" data-home="${t.id}">Lifted at home?</button>` : ''}</li>`
  }).join('')}<li class="ask ${q && q.w <= b + 1e-6 ? 'has' : ''}"><label><span class="pic" style="--k:${q ? filled(q.w) : '0%'}"><input id="ask" inputmode="decimal" autocomplete="off" maxlength="5" placeholder="?" aria-label="Weight in ${s.unit}" value="${esc(ui.ask || '')}"></span><b>Something else</b><span class="soft">Type its weight in ${s.unit}</span></label><span class="says" role="status">${q ? verdict(q) : ''}</span></li></ul>${dates && !idle ? '<p class="soft">The dates only hold if the arm stays the same every week.</p>' : ''}`
}

// The thing she can lift again, and how she got there.
function lifted(t, closed) {
  const w = perArm(t, s.unit), first = s.log[0], from = Math.max(0, ...Object.values(first.plan).filter(v => v !== null))
  moment({ closed, log: s.log, target: w, unit: s.unit, date, calm: calm.matches, things: shelfList().map(x => ({ id: x.id, w: perArm(x, s.unit) })).filter(x => x.w <= w + 1e-6), title: `${you('You', 'Ruth')} lifted ${label(t)}.`, text: `${you('You', 'She')} started ${from ? `at ${W(from)}` : 'with no weight'} on ${date(first.at)}.` })
}

/* ---------- Pages ---------- */
const evidence = () => `<section class="why"><div><h2>Women were told different limits.</h2><p>Lymph nodes are often taken out with breast cancer, and the arm on that side can swell for good.</p><dl class="limits"><div><dt>2 lb</dt><dd>a doctor in Philadelphia, <a href="https://time.com/archive/6933728/benefits-seen-in-postcancer-weight-lifting/" target="_blank" rel="noopener">Time, 2009</a></dd></div><div><dt>5 lb</dt><dd>"long-running advice", <a href="https://whyy.org/articles/09mkweight/" target="_blank" rel="noopener">WHYY, 2010</a></dd></div><div><dt>15 lb</dt><dd>the most that many women were allowed, <a href="https://time.com/archive/6933728/benefits-seen-in-postcancer-weight-lifting/" target="_blank" rel="noopener">Time, 2009</a></dd></div></dl></div>
<div class="bars"><h3>Then 141 women with a swollen arm joined a trial. This many had a flare-up within a year.</h3><p><span style="--w:14"></span><b>14%</b> of the women who lifted weights</p><p><span class="grey" style="--w:29"></span><b>29%</b> of the women who didn't</p><p class="note">They started at a pound or less and went up slowly. Armwise uses their plan. <a href="/plan.html">Read it</a></p></div></section>`
const hero = () => `<section class="hero"><div><h1>How much can you lift after breast cancer?</h1>${ui.flash ? `<p class="alert">${esc(ui.flash)}</p>` : ''}<p>Women have been told to stop at 2 pounds, at 5 or at 15. Armwise finds out what your own arm can take. You start at one pound, and your Hevy routine gets half a pound heavier when the arm stays the same.</p><div class="row">${button('start', 'Try a workout', 'main')}<a class="button" href="${me?.connected ? '#setup' : '/api/login'}">${me?.connected ? 'Set up my own' : 'Connect Hevy'}</a></div></div><div class="live" aria-hidden="true">${figure('curl')}</div></section>`
function today() {
  if (!$('.today')) main.innerHTML = '<div id="top"></div><div class="today"><section class="card" aria-live="polite"><div class="in"></div></section><section class="shelf"></section></div><div id="end"></div>'
  put('#top', SCENE ? '' : isRuth() ? hero() + '<p class="lead"><b>Example: Ruth.</b> She is fictional. Eleven weeks ago she started at 1 lb.</p>' : s.mode === 'try' ? '<p class="lead"><b>Test mode.</b> You can skip ahead in time here. Armwise changes the weights in your Hevy routine. <a href="#setup">Set it up for yourself</a></p>' : '')
  put('.card .in', card(), true); put('.shelf', shelf()); put('#end', isRuth() && !SCENE ? evidence() : '')
}
function chart(e) {
  const pts = s.log.map(l => ({ t: +new Date(l.at), w: l.plan[e.key] ?? null })), t0 = pts[0].t, t1 = Math.max(now(), t0 + 7 * DAY), high = Math.max(...pts.map(p => p.w || 0), s.step), X = t => 4 + 250 * (t - t0) / (t1 - t0), Y = w => 84 - 62 * (w || 0) / high
  const d = pts.map((p, i) => (i ? `H${X(p.t).toFixed(1)}V${Y(p.w).toFixed(1)}` : `M${X(p.t)} ${Y(p.w)}`)).join('') + `H${X(t1)}`
  const bad = s.checks.filter(c => c.answer === 'worse' && (!c.suspects.length || c.suspects.includes(e.key))), p = s.plan[e.key]
  // The first and the highest weight stand on the line, so that a therapist can read them from the print.
  const peak = pts.find(p => p.w === high), first = pts[0].w || 0, x = peak ? X(peak.t) : 0, tags = (peak ? `<text class="tag" x="${x > 190 ? 254 : x}" y="15" ${x > 190 ? 'text-anchor="end"' : ''}>${W(high)}</text>` : '') + (first < high && x > 62 ? `<text class="tag" x="4" y="${Y(Math.max(...pts.filter(p => X(p.t) < 50).map(p => p.w || 0))) - 7}">${W(first)}</text>` : '')
  return `<div><h3>${e.name}, ${p.skip ? 'left out' : W(p.w)}</h3><svg class="chart" viewBox="0 0 260 104" role="img" aria-label="${e.name}: from ${W(pts[0].w || 0)} to ${W(p.w)}"><path class="under" d="${d}V84H4Z"/><path class="over" d="${d}"/>${tags}${bad.map(c => `<circle cx="${X(+new Date(c.at))}" cy="84" r="6"/>`).join('')}<text x="4" y="102">${date(t0)}</text><text x="254" y="102" text-anchor="end">${date(t1)}</text></svg></div>`
}
const ARM = '<svg class="where-to" viewBox="0 0 300 96" role="img" aria-label="An arm with a tape around the upper arm and around the forearm"><path d="M4 26C60 14 104 22 142 32c44 6 90 8 128 12 14 2 22 6 22 12s-8 10-22 10c-40 2-84 6-128 14C104 88 60 90 4 82Z" fill="#cfced6"/><path d="M84 17c8 20 8 50 0 71M206 38c5 12 5 24 0 36" fill="none" stroke="#17161a" stroke-width="7"/><path d="M146 6v14M146 6h0" stroke="#5b5963" stroke-width="3"/><text x="154" y="16">elbow</text></svg>'
const FIELDS = [['left_bicep_cm', 'Left upper arm'], ['right_bicep_cm', 'Right upper arm'], ['left_forearm_cm', 'Left forearm'], ['right_forearm_cm', 'Right forearm']]
function record() {
  const list = isRuth() ? s.sizes : sizes, side = s.arm === 'right' ? 'right' : 'left', worse = s.checks.filter(c => c.answer === 'worse'), num = v => (v ? v.toFixed(1) : '')
  const grown = list.length > 1 && s.arm !== 'both' ? armChange(list[0], list.at(-1), side).filter(x => x.check) : []
  const done = all().filter(x => new Date(x.start) >= new Date(s.started) && s.exercises.some(e => x.ex[e.id]?.length)).length
  return `<div class="record"><div class="head"><h1>${you('Your progress', "Ruth's progress")}</h1><button class="main noprint" data-do="print">Print for ${you('my', 'her')} therapist</button></div>
  <dl class="facts"><div><dt>Since</dt><dd>${date(s.started)}</dd></div><div><dt>Workouts</dt><dd>${done}</dd></div><div><dt>Treated arm</dt><dd>${Cap(s.arm)}</dd></div><div><dt>Arm got worse</dt><dd>${worse.length ? names(worse.map(c => date(c.at))) : 'Never'}</dd></div></dl>
  <section><h2>Weights</h2>${done ? `<div class="multi">${s.exercises.filter(e => !s.off?.includes(e.key)).map(chart).join('')}</div>` : '<p>They show up here after your first workout.</p>'}${worse.length ? '<p class="soft">A red dot is a day when the arm was worse.</p>' : ''}</section>
  <section><h2>Arm size in cm</h2>${grown.length ? `<p class="alert">The ${side} arm measures ${Math.round(grown[0].arm * 100)}% more than the first time, and the other arm didn't grow with it. In the trial, a rise of 5% was a reason to see a lymphedema therapist.</p>` : ''}${list.length ? `<div class="wide"><table><thead><tr><th>Date</th>${FIELDS.map(f => `<th>${f[1]}</th>`).join('')}</tr></thead><tbody>${list.map(m => `<tr><td>${date(m.date)}</td>${FIELDS.map(f => `<td>${num(m[f[0]])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p>Nothing measured yet.</p>'}
  ${isRuth() ? '' : `<form id="size" class="noprint"><h3>Measure once a month</h3><div class="measure">${ARM}<p>Put a soft tape around both arms at the same two places every time, for example 10 cm above and 10 cm below the elbow.</p></div><div class="grid">${FIELDS.map(([k, t]) => `<label>${t}<input type="number" name="${k}" min="10" max="90" step="0.1" inputmode="decimal"></label>`).join('')}</div><label class="tick"><input type="checkbox" name="consent"><span>Armwise may save these sizes, which are health data, in my Hevy body measurements.</span></label><button>Save in Hevy</button></form>`}</section>
  <p class="printonly">A weight goes up by ${W(s.step)} after two full workouts and at least a week, if the arm feels as usual. If the arm gets worse, the exercise gets lighter or is left out. Source: PAL trial, PMC2730488 and PMC5738921.${isRuth() ? ' Ruth is fictional, and her numbers are simulated.' : ''}</p></div>`
}

/* Setup: one question on each screen */
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const blank = () => ({ step: 'ok', ok: '', arm: '', unit: /^en-(US|GB)/.test(navigator.language) ? 'lb' : 'kg', goal: '', days: [1, 4], own: null, raw: null, use: true, looking: null, note: false, past: [] })
const NOTE = v => `<label class="tick"><input type="checkbox" id="note" ${v ? 'checked' : ''}><span>Write how my arm felt into my private Armwise workouts in Hevy. If I change phones, Armwise can read it there. This is health data.</span></label>`
const path = () => (setup.ok === 'try' ? ['ok', 'unit'] : ['ok', 'arm', 'unit', ...(setup.raw ? ['old'] : []), 'goal', 'days'])
// The weights of an earlier plan, in the unit she has just chosen.
const earlier = d => Object.fromEntries(Object.entries(d.raw || {}).map(([k, kg]) => [k, Math.round(fromKg(kg, d.unit) / UNITS[d.unit].step) * UNITS[d.unit].step]))
const said = (old, unit) => { const l = Object.entries(old), w = l[0]?.[1]; return l.every(x => x[1] === w) ? `Every weight is at ${W(w, unit)}` : Cap(names(l.map(([k, w]) => `${EXERCISES.find(e => e.key === k).name.toLowerCase()} ${W(w, unit)}`))) }
function setupPage() {
  setup ||= blank(); const d = setup, i = path().indexOf(d.step), pick = (k, v, t, sub = '') => `<button class="choice" data-set="${k}" data-v="${v}" aria-pressed="${String(d[k]) === String(v)}"><b>${t}</b>${sub ? `<span>${sub}</span>` : ''}</button>`
  const body = {
    ok: () => `<h1>Has your doctor or therapist said you can lift weights?</h1><div class="choices">${pick('ok', 'yes', 'Yes')}${pick('ok', 'no', 'Not yet')}${pick('ok', 'try', "I'm only testing Armwise", 'Choose this if you are a judge. It adds one routine to your Hevy.')}</div>${d.ok === 'no' ? '<p class="alert">Please ask them first. You can print <a href="/plan.html">the plan</a> and take it with you.</p>' : ''}`,
    arm: () => `<h1>Which arm was treated?</h1><div class="choices">${pick('arm', 'left', 'Left')}${pick('arm', 'right', 'Right')}${pick('arm', 'both', 'Both')}</div>`,
    old: () => `<h1>Your Hevy already has an Armwise workout.</h1><div class="choices">${pick('use', true, 'Carry on with it', esc(said(earlier(d), d.unit)))}${pick('use', false, `Start again at ${W(UNITS[d.unit].start, d.unit)}`)}</div>`,
    unit: () => `<h1>Are your weights in pounds or kilograms?</h1><div class="choices">${pick('unit', 'lb', 'Pounds', 'You start with 1 lb.')}${pick('unit', 'kg', 'Kilograms', 'You start with 0.25 kg.')}</div>`,
    goal: () => `<h1>What do you want to lift again?</h1><div class="choices pics">${THINGS.filter(t => !t.rare && !['soup', 'melon'].includes(t.id)).map(t => `<button class="choice" data-set="goal" data-v="${t.id}" aria-pressed="${d.goal === t.id}">${art(t.id)}<b>${Cap(t.name)}</b></button>`).join('')}</div><details ${d.own ? 'open' : ''}><summary>Something else</summary><div class="add"><label>What is it?<input id="on" maxlength="40" value="${esc(d.own?.name || '')}"></label><label>Weight in ${d.unit}<input id="ow" type="number" min="0.1" max="200" step="any" inputmode="decimal" value="${d.own?.w || ''}"></label><label class="tick"><input id="ot" type="checkbox" ${d.own?.two ? 'checked' : ''}><span>I need both arms for it</span></label></div></details>`,
    days: () => `<h1>Which two days suit you?</h1><p>Leave at least one day between them.</p><div class="choices week">${[1, 2, 3, 4, 5, 6, 0].map(n => `<button class="choice" data-day="${n}" aria-pressed="${d.days.includes(n)}"><b>${DAYS[n].slice(0, 3)}</b></button>`).join('')}</div>${NOTE(d.note)}`,
  }[d.step]()
  const last = i === path().length - 1 && !d.looking, free = { ok: d.ok && d.ok !== 'no', arm: d.arm, old: true, unit: true, goal: true, days: d.days.length === 2 && ![1, 6].includes(Math.abs(d.days[0] - d.days[1])) }[d.step]
  return `<div class="setup"><p class="soft">Step ${i + 1} of ${d.ok ? path().length : 5}</p>${trouble ? `<p class="alert" role="alert">${esc(trouble)}</p>` : ''}${body}<div class="row">${`<button class="main" data-do="${last && d.ok ? 'begin' : 'forward'}" ${free && !busy ? '' : 'disabled'}>${busy ? (last ? 'Putting it in Hevy' : 'Looking in Hevy') : last && d.ok ? 'Put my workout in Hevy' : 'Next'}</button>`}${i ? button('backward', 'Back', 'plain') : ''}</div></div>`
}
async function forward() {
  const d = setup
  if (d.step === 'unit' && d.looking) { busy = true; draw(); await d.looking; busy = false; if (setup !== d) return }
  if (d.step === 'goal') { const n = $('#on').value.trim(), w = parseFloat($('#ow').value); if (n && !(w > 0 && w <= 200)) return say('Please add its weight.'); d.own = n ? { id: 'own', name: n, w, two: $('#ot').checked } : null; if (d.own) d.goal = 'own' }
  d.step = path()[path().indexOf(d.step) + 1]; draw(); scrollTo({ top: 0 })
}
// Finds the routine and the workouts again on a new phone.
async function lookForOld(d) {
  try {
    const r = await api('routine'), ids = await templates(), raw = {}
    const past = (await api('workouts?since=' + encodeURIComponent(new Date(Date.now() - 730 * DAY).toISOString()))).workouts.filter(x => x.title === 'Armwise')
    for (const e of EXERCISES) { const x = r.now?.find(x => x.id === ids[e.key]), y = past.find(x => x.ex[ids[e.key]]?.length)?.ex[ids[e.key]].map(v => v.kg || 0), kg = x?.kg.length ? x.kg[0] : y && Math.max(...y); if (kg !== undefined) raw[e.key] = kg }
    if (Object.keys(raw).length && (past.length || Object.values(raw).some(kg => kg > UNITS.lb.kg + .01))) { d.raw = raw; d.past = past }
  } catch {}
  d.looking = null
}
let found = null
async function templates() {
  if (found) return found; const l = (await api('exercises')).exercises
  return (found = Object.fromEntries([...EXERCISES, ...LEGS].map(e => [e.key, e.find.map(n => l.find(x => x.title.toLowerCase() === n.toLowerCase())).find(Boolean)?.id]).filter(x => x[1])))
}
async function begin() {
  if (busy) return; const d = setup, trying = d.ok === 'try'; busy = true; trouble = ''; draw()
  try {
    const ids = await templates(), own = l => l.filter(e => ids[e.key]).map(e => ({ key: e.key, name: e.name, id: ids[e.key] })), ex = own(EXERCISES); if (!ex.length) throw Error('Hevy does not have these exercises.')
    const old = await api('routine')
    real = []; let n = fresh({ exercises: ex, legs: own(LEGS), slow: !trying && !(d.raw && d.use), note: !trying && !!d.note, unit: d.unit, now: Date.now(), weights: d.raw && d.use && !trying ? earlier(d) : {}, mode: trying ? 'try' : 'me', arm: d.arm || 'left', goal: d.goal || (trying ? 'child' : null), own: d.own, days: trying ? [] : d.days, routine: old.routine })
    if (d.raw && d.use && d.past.length && !trying) { n = rebuild(n, d.past.map(x => ({ ...x, note: x.note && { ...x.note, suspects: x.note.suspects.filter(k => n.plan[k]) } }))); real = d.past }
    made = []; if (old.routine) n.sent = (old.now || []).map(x => x.id) // what the old routine lacks is added
    // The test starts in the second workout of the first week, so that the first answer already changes the weights.
    if (trying) { const t = Date.now(), x = session(n, t + 2 * DAY); made = [x]; n = { ...n, ahead: 6.05, checks: [{ at: iso(t + 3 * DAY), answer: 'calm', suspects: [], session: x.id }] } }
    const limit = readLimit(localStorage.getItem(PENDING), d.unit) || (!trying && old.limit ? readLimit(old.limit, d.unit) : null); if (limit) n = capped(n, limit, Date.now())
    s = await toHevy(n); localStorage.removeItem(PENDING); ui = {}; setup = null; keep(); busy = false; location.hash = trying ? '#today' : '#ready'
  } catch (e) { busy = false; failed(e); draw(); scrollTo({ top: 0 }) }
}
// Her goal gets a date on the first day.
function then() { const t = shelfList().find(t => t.id === s.goal), c = t && canLift(s, perArm(t, s.unit), now()); return c?.at ? `<p>If your arm stays the same every week, you can lift ${esc(t.name)} ${low(around(c.at))}.</p>` : '' }
const ready = () => `<div class="setup"><h1>Your workout is in Hevy.</h1><p>You need light dumbbells, and ${s.unit === 'lb' ? 'half-pound' : '250 g'} wrist weights for the steps in between.</p>${s.limit ? `<p>No weight goes above ${W(s.limit)}, your therapist's limit.</p>` : ''}${opened(s, all()).length === 3 ? '<p>The first workout has three exercises. Three more come in each of the next two.</p>' : ''}${then()}<div class="row"><button class="main" data-do="start">Start the workout</button>${s.days?.length ? '<button data-do="calendar">Add the days to my calendar</button>' : ''}</div><p><a href="#today">Later</a></p></div>`
function calendar() {
  const code = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'], two = n => String(n).padStart(2, '0'), stamp = d => `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}`
  const event = (id, shift, hour, title, text) => { const l = s.days.map(d => (d + shift) % 7), d = new Date(); while (l.length && !l.includes(d.getDay())) d.setDate(d.getDate() + 1); return ['BEGIN:VEVENT', `UID:${id}-armwise`, `DTSTAMP:${stamp(new Date())}T000000Z`, `DTSTART:${stamp(d)}T${two(hour)}0000`, 'DURATION:PT30M', `RRULE:FREQ=WEEKLY;BYDAY=${l.map(x => code[x]).join()}`, `SUMMARY:${title}`, `DESCRIPTION:${text}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'] }
  file('armwise.ics', 'text/calendar', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Armwise//EN', ...event('train', 0, 10, 'Armwise workout', location.origin), ...event('check', 1, 10, 'How is my arm today?', location.origin), 'END:VCALENDAR'].join('\r\n'))
}
function file(name, type, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000) }

/* The therapist's limit comes with a link: #limit=5lb, or #limit=none */
const PENDING = 'armwise:limit', sent = () => { let v = page().slice(6); try { v = decodeURIComponent(v) } catch {} return v }
function limitPage() {
  const raw = sent(), none = raw === 'none', w = none ? null : readLimit(raw, s.unit), bad = !none && !w, own = !isRuth(), over = w ? s.exercises.filter(e => s.plan[e.key].w > w + 1e-9) : []
  if (bad) return `<div class="setup"><h1>This link has no weight in it.</h1><p>Please ask your therapist for a new one.</p><div class="row"><a class="button main" href="#today">Back to Armwise</a></div></div>`
  if (none && !s.limit) return `<div class="setup"><h1>There is no limit now.</h1><p>The weights go up as in the plan.</p><div class="row"><a class="button main" href="#today">Back to Armwise</a></div></div>`
  const goes = over.length ? `<p>${over.length === s.exercises.length ? `${you('Your', "Ruth's")} weights go` : `${Cap(names(over.map(e => e.name.toLowerCase())))} ${over.length > 1 ? 'go' : 'goes'}`} down to ${W(w)} now.</p>` : ''
  return `<div class="setup">${trouble ? `<p class="alert" role="alert">${esc(trouble)}</p>` : ''}<h1>${none ? "Your therapist took the limit away." : `Your therapist set a limit of ${W(w)}.`}</h1><p>${none ? 'The weights can go up again as in the plan.' : 'No weight goes above it.'}</p>${own || SCENE ? goes : ''}<div class="row">${own ? `${button('uselimit', busy ? 'Saving in Hevy' : none ? 'Take it away' : 'Use this limit', 'main')}<a class="button" href="#today">Not now</a>` : `${button('keeplimit', 'Connect Hevy and use it', 'main')}${button('uselimit', 'Try it with Ruth')}`}</div></div>`
}
async function useLimit() {
  const raw = sent(), w = raw === 'none' ? null : readLimit(raw, s.unit), n = capped({ ...s, last: null, undo: null }, w, now()); busy = !isRuth(); trouble = ''; draw()
  try { s = await toHevy(n); keep(); busy = false; location.hash = '#today'; setTimeout(() => say(w ? `No weight goes above ${W(w)} now.` : 'The limit is gone.'), 60) } catch (e) { busy = false; failed(e); draw() }
}

/* Settings, for people who use it with their own arm */
function settings() {
  const e = (ui.edit ||= { off: [...(s.off || [])], note: !!s.note, arm: s.arm, days: [...s.days], goal: s.goal, w: Object.fromEntries(s.exercises.map(x => [x.key, s.plan[x.key].w])) })
  const opt = (k, v, t) => `<button data-edit="${k}" data-v="${v}" aria-pressed="${e[k] === v}">${t}</button>`, goals = [...THINGS.filter(t => !t.rare && !['soup', 'melon'].includes(t.id)), ...(s.own ? [s.own] : [])]
  return `<div class="setup"><h1>Settings</h1>${trouble ? `<p class="alert" role="alert">${esc(trouble)}</p>` : ''}
  <section><h2>Training days</h2><div class="row chips">${[1, 2, 3, 4, 5, 6, 0].map(n => `<button data-eday="${n}" aria-pressed="${e.days.includes(n)}">${DAYS[n].slice(0, 3)}</button>`).join('')}</div><p><button class="plain" data-do="calendar">Add them to my calendar</button></p></section>
  <section><h2>Goal</h2><div class="row chips">${goals.map(t => opt('goal', t.id, esc(Cap(t.name)))).join('')}</div></section>
  <section><h2>Treated arm</h2><div class="row chips">${opt('arm', 'left', 'Left')}${opt('arm', 'right', 'Right')}${opt('arm', 'both', 'Both')}</div></section>
  <section><h2>Exercises</h2><p>Take out what you can't do. Only change a weight if your therapist agreed.</p><table class="plan"><tbody>${[...s.exercises, ...(s.legs || [])].map(x => { const on = !e.off.includes(x.key), arm = s.plan[x.key]; return `<tr class="${on ? '' : 'out'}"><td><label class="tick"><input type="checkbox" data-off="${x.key}" ${on ? 'checked' : ''}><span>${x.name}</span></label></td><td>${!on ? 'Left out' : arm ? `<span class="step"><button data-w="${x.key}" data-by="-1" aria-label="${x.name} lighter">−</button><output>${W(e.w[x.key])}</output><button data-w="${x.key}" data-by="1" aria-label="${x.name} heavier">+</button></span>` : 'No weights'}</td></tr>` }).join('')}</tbody></table></section>
  <section><h2>Your therapist's limit</h2><p>${s.limit ? `No weight goes above ${W(s.limit)}.` : 'There is none.'} Your therapist can set it at <a href="/limit">${location.host}/limit</a>.</p></section>
  <section><h2>Changing phones</h2>${NOTE(e.note)}</section>
  <div class="row"><button class="main" data-do="keepedit" ${busy || !e.days.length || s.exercises.every(x => e.off.includes(x.key)) ? 'disabled' : ''}>${busy ? 'Saving in Hevy' : 'Save'}</button><a class="button" href="#today">Cancel</a></div>
  <section class="data"><h2>Your data</h2><p>${s.note ? 'Your answers about your arm are in this browser and on your private workouts in Hevy.' : 'Your answers about your arm are only in this browser. Save a copy before you change phones.'}</p><div class="row"><button data-do="copy">Save a copy</button><button data-do="open">Open a copy</button></div>${forget()}<input type="file" id="file" accept="application/json" hidden></section></div>`
}
// Kept in the state, because the page can be drawn again between the two presses.
const SURE = { me: "Press again to delete them. This can't be undone.", try: 'Press again to end it' }
const forget = () => `<p><button class="plain" data-do="forget">${ui.sure ? SURE.me : 'Delete my answers and disconnect'}</button></p>`
async function keepEdit() {
  const e = ui.edit, n = structuredClone(s), t = iso(); delete n.undo; let moved = JSON.stringify([...e.off].sort()) !== JSON.stringify([...(s.off || [])].sort())
  for (const x of s.exercises) if (s.off?.includes(x.key) && !e.off.includes(x.key)) n.plan[x.key].since = t
  n.off = e.off
  for (const x of s.exercises) { const p = n.plan[x.key], w = e.w[x.key]; if (p.w !== w) { moved = true; n.plan[x.key] = { ...p, w, since: t, calm: p.calm === null ? null : Math.min(p.calm, w) } } }
  Object.assign(n, { note: e.note, arm: e.arm, days: e.days, goal: e.goal, last: null }); if (moved) n.log.push({ at: t, plan: Object.fromEntries(s.exercises.map(x => [x.key, n.plan[x.key].skip || n.off.includes(x.key) ? null : n.plan[x.key].w])) })
  busy = true; trouble = ''; draw()
  try { s = moved ? await toHevy(n) : n; keep(); ui.edit = null; busy = false; location.hash = '#today' } catch (x) { busy = false; failed(x); draw(); scrollTo({ top: 0 }) }
}

/* ---------- Drawing ---------- */
const calm = matchMedia('(prefers-reduced-motion:reduce)'), shown = new WeakMap()
// Only a part whose content changed is replaced. The card slides to its new height, so that nothing below it jumps.
function put(q, html, slide) {
  const e = $(q); if (shown.get(e) === html) return; const first = !shown.has(e), h = e.offsetHeight
  const k = q === '.shelf' ? Object.fromEntries([...e.querySelectorAll('.pic')].map(p => [p.closest('li').dataset.thing, p.style.getPropertyValue('--k')])) : null
  shown.set(e, html); e.innerHTML = html
  if (k) for (const p of e.querySelectorAll('.pic')) { const to = p.style.getPropertyValue('--k'), was = k[p.closest('li').dataset.thing]; if (was && was !== to) { p.style.setProperty('--k', was); void p.offsetWidth; p.style.setProperty('--k', to) } }
  if (slide && !first && !calm.matches) { const to = e.offsetHeight; if (Math.abs(to - h) > 2) e.animate([{ height: h + 'px' }, { height: to + 'px' }], { duration: 320, easing: 'cubic-bezier(.2,.7,.2,1)' }); e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' }) }
}
function reveal() { const y = $('.today')?.getBoundingClientRect().top; if (y < 0 || y > innerHeight * .45) scrollTo({ top: scrollY + y - 12, behavior: calm.matches ? 'auto' : 'smooth' }) }
const page = () => location.hash.slice(1) || 'today'
function draw() {
  if (!s) return; const p = page(), own = me?.connected && !isRuth()
  document.querySelectorAll('nav a').forEach(a => (a.hash === '#' + p ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')))
  $('#who').innerHTML = own ? (isMe() ? '<a href="#settings">Settings</a>' : `<button class="plain" data-do="forget">${ui.sure ? SURE.try : 'End the test'}</button>`) : me?.connected ? '<a href="#setup">Set up</a>' : '<a href="/api/login">Connect Hevy</a>'
  if (p === 'setup' && me?.connected) main.innerHTML = setupPage()
  else if (p === 'settings' && isMe()) main.innerHTML = settings()
  else if (p === 'ready' && isMe()) main.innerHTML = ready()
  else if (p.startsWith('limit=')) main.innerHTML = limitPage()
  else if (p === 'record') main.innerHTML = record()
  else today()
  // Inside the judges' page, the routine beside the app follows every change.
  if (SCENE && parent !== window) parent.postMessage({ armwise: { items: items(s), names: Object.fromEntries([...s.exercises, ...s.legs].map(e => [e.id, e.find || e.name])), unit: s.unit, limit: s.limit ? { w: s.limit, unit: s.unit } : null, stopped: !!s.stopped, said: s.last?.said || '' } }, location.origin)
}
const stay = () => { const y = scrollY; draw(); scrollTo({ top: y, behavior: 'instant' }) }
function say(t, b) { $('#msg')?.remove(); const e = document.createElement('div'); e.id = 'msg'; e.setAttribute('role', 'status'); e.textContent = t; if (b) { const x = document.createElement('button'); x.className = 'plain'; x.textContent = b[0]; x.onclick = () => { b[1](); e.remove() }; e.append(x) } document.body.append(e); setTimeout(() => e.remove(), 6000) }
// The figure on the first screen keeps lifting while it can be seen.
let rolling = 0
function roll(t) { const f = $('.live .figure'); if (f && !document.body.classList.contains('locked')) pose(f, 'curl', calm.matches ? .5 : lift(t)); rolling = requestAnimationFrame(roll) }

const does = {
  uselimit: useLimit, keeplimit: () => { localStorage.setItem(PENDING, sent()); location.href = '/api/login' }, start: () => start(), legs: () => start(true), undo, begin, forward, calendar, calm: () => answer('calm'), worse: () => answer('worse', ui.pick || []), pick: () => { ui.pick = []; draw() }, back: () => { ui.pick = null; draw() },
  lighter: () => rest(true), same: () => rest(false), day: () => pass('day'), week: () => pass('week'), weeks: () => pass('weeks'), fine: () => { s = { ...s, last: null, undo: null }; keep(); draw() }, go: () => { ui.go = true; draw() },
  sooner: () => { ui.sooner = true; ui.after = null; draw() }, resave: () => saveWorkout(ui.after?.state === 'failed'),
  stop: () => { s = { ...s, stopped: iso(), last: null, undo: null }; ui.pick = null; keep(); draw() }, cleared: () => { s = { ...s, stopped: null }; keep(); draw() },
  backward: () => { setup.step = path()[path().indexOf(setup.step) - 1]; trouble = ''; draw() }, keepedit: keepEdit, print: () => print(),
  copy: () => { const { undo, ...o } = s; file('armwise-copy.json', 'application/json', JSON.stringify(o)) }, open: () => $('#file').click(),
  forget: b => {
    if (!ui.sure) { ui.sure = true; b.textContent = SURE[s.mode]; return }
    const k = store(), h = half(); api('logout', {}).catch(() => {}).then(() => { for (const x of [k, h, 'armwise:' + me.id]) localStorage.removeItem(x); hint(null); me = { connected: false }; ui = {}; found = null; first(); location.hash = '#today'; draw(); say('Done. You can delete the Armwise routine in Hevy.') })
  },
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled || b.closest('.player')) return; if (!b.closest('#msg')) $('#msg')?.remove(); const d = b.dataset
  if (d.do) { if (!busy) does[d.do](b) }
  else if (d.pick) { ui.pick = ui.pick.includes(d.pick) ? ui.pick.filter(x => x !== d.pick) : [...ui.pick, d.pick]; b.setAttribute('aria-pressed', ui.pick.includes(d.pick)); $('[data-do=worse]').textContent = ui.pick.length > 1 ? 'Make them lighter' : ui.pick.length ? 'Make it lighter' : "I can't tell, make all lighter" }
  else if (d.home) { const id = d.home, t = shelfList().find(t => t.id === id); s = { ...s, home: { ...s.home, [id]: iso() } }; keep(); draw(); lifted(t, () => say(`${Cap(label(t))} is marked as lifted.`, ['Undo', () => { const { [id]: _, ...h } = s.home; s = { ...s, home: h }; keep(); draw() }])) }
  else if (d.set) {
    const same = setup[d.set]; setup[d.set] = d.set === 'use' ? d.v === 'true' : d.v; if (d.set === 'ok' && d.v === 'yes' && same !== 'yes' && !setup.raw) setup.looking = lookForOld(setup)
    if (d.set === 'goal') { setup.own = null } stay(); $(`[data-set=${d.set}][data-v="${d.v}"]`)?.focus({ preventScroll: true })
  }
  else if (d.day || d.eday) { const o = d.day ? setup : ui.edit, n = +(d.day || d.eday); o.days = o.days.includes(n) ? o.days.filter(x => x !== n) : [...o.days, n].slice(-2); stay(); $(`[data-${d.day ? 'day' : 'eday'}="${n}"]`)?.focus({ preventScroll: true }) }
  else if (d.edit) { ui.edit[d.edit] = d.v; stay(); $(`[data-edit=${d.edit}][data-v="${d.v}"]`)?.focus({ preventScroll: true }) }
  else if (d.w) { const max = s.limit || MOST[s.unit]; ui.edit.w[d.w] = Math.min(max, Math.max(0, ui.edit.w[d.w] + UNITS[s.unit].step * d.by)); b.parentNode.querySelector('output').textContent = W(ui.edit.w[d.w]) }
})
document.addEventListener('change', async e => {
  if (e.target.dataset.off) { const o = ui.edit, k = e.target.dataset.off; o.off = o.off.includes(k) ? o.off.filter(x => x !== k) : [...o.off, k]; stay(); $(`[data-off=${k}]`)?.focus({ preventScroll: true }); return }
  if (e.target.id === 'note') { (setup || ui.edit).note = e.target.checked; return }
  if (e.target.id !== 'file') return
  try { s = fromCopy(JSON.parse(await e.target.files[0].text())); ui = {}; keep(); await refresh(); location.hash = '#today'; draw(); say('Your copy is open.') } catch { say('This file is not a copy from Armwise.') }
})
// The answer changes while she types. Only this one tile is touched.
document.addEventListener('input', e => {
  if (e.target.id !== 'ask') return; ui.ask = e.target.value; const q = asked(), li = e.target.closest('li')
  li.classList.toggle('has', !!q && q.w <= best(s) + 1e-6); li.querySelector('.pic').style.setProperty('--k', q ? filled(q.w) : '0%'); li.querySelector('.says').textContent = q ? verdict(q) : ''
})
document.addEventListener('submit', async e => {
  e.preventDefault(); if (e.target.id !== 'size' || busy) return; const f = new FormData(e.target), v = {}; for (const [k, x] of f) if (k !== 'consent' && x) v[k] = parseFloat(x)
  if (!Object.keys(v).length) return say('Please fill in at least one size.'); if (!f.get('consent')) return say('Please tick the box first.')
  const b = e.target.querySelector('button'); b.disabled = true; b.textContent = 'Saving in Hevy'; busy = true; const t = new Date(), two = n => String(n).padStart(2, '0')
  try { await api('arm', { date: `${t.getFullYear()}-${two(t.getMonth() + 1)}-${two(t.getDate())}`, consent: true, ...v }); await loadSizes(); busy = false; stay(); say('Saved in your Hevy body measurements.') } catch (x) { busy = false; say(x.message); b.disabled = false; b.textContent = 'Save in Hevy' }
})
addEventListener('hashchange', async () => {
  const p = page(); if (p !== 'setup') setup = null; ui.pick = null; ui.sure = false; ui.edit = null; trouble = ''; draw(); scrollTo({ top: 0, behavior: 'instant' })
  if (!calm.matches) main.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 })
  if (p === 'record' && me?.connected && !isRuth()) { await loadSizes(); if (page() === 'record') stay() }
})
// Workouts done in Hevy itself count too, so Armwise looks again whenever she comes back to the page.
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !s || !isMe() || busy || ui.pick || document.body.classList.contains('locked') || page() !== 'today') return
  const had = lastSession(s, all())?.start; await refresh(); const l = lastSession(s, all())?.start; if (l && l !== had) { s = { ...s, last: null, undo: null }; ui.after = null } draw()
})

/* ---------- Start ---------- */
const from = location.hash.slice(1)
function first() {
  if (SCENE) { const r = scene(Date.now()); s = r.s; made = r.made; return }
  const kept = me?.connected && load()
  if (kept) { s = kept; for (const k of s.kept || []) { k.busy = false; if (from === 'connected') k.refused = false } made = s.made || []; if (isMe() && s.last && days(s.last.at, Date.now()) > .5) s.last = null } else { const r = ruth(Date.now()); s = r.s; made = r.sessions }
}
const FLASH = { 'old-link': 'That sign-in took too long. Please connect again.', declined: 'Hevy was not connected, and nothing was changed.', 'not-connected': 'Hevy did not accept the sign-in. Please try again.', 'setup-missing': 'Hevy is not connected to this site yet, so only the example works.' }
if (FLASH[from]) { ui.flash = FLASH[from]; history.replaceState(null, '', '/') }
const known = SCENE ? null : hinted(); if (known?.id) me = { connected: true, ...known }
first(); if (from === 'connected' && !(me && load())) main.innerHTML = '<p class="wait">Connecting to Hevy.</p>'; else { if (from === 'connected') history.replaceState(null, '', '/'); draw() }
rolling = requestAnimationFrame(roll); if (SCENE) document.documentElement.classList.add('scene')
if (!SCENE) api('me').catch(() => null).then(async r => {
  if (!r) { if (from === 'connected') location.hash = '#today'; return } // offline: go on with what is here
  const was = me?.id, before = s; me = r; hint(r.connected ? r : null)
  if (r.connected ? r.id !== was : was) first(); else s = before // whatever was pressed in the meantime stays
  if (from === 'connected') history.replaceState(null, '', '/#' + (isRuth() ? 'setup' : 'today'))
  draw(); if (isMe()) { await refresh(); if (page() === 'record') await loadSizes(); draw() }
})
