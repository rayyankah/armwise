import { EXERCISES, UNITS, DAY, decide, afterBreak, weeksOff, lastSession, fresh, toKg, fromKg, setsFor, best, reach, need, days, armChange, mine } from './rules.js'
import { ruth, session, THINGS } from './sample.js'
const $ = q => document.querySelector(q), main = $('#main')
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
let me = null, s = null, sessions = [], real = [], ui = {}, draft = null, busy = false, trouble = '', sizes = []
const isRuth = () => s?.mode === 'ruth', now = () => Date.now() + (s?.ahead || 0) * DAY
const you = (a, b) => (isRuth() ? b : a), W = (w, u = s.unit) => (w ? `${+w.toFixed(2)} ${u}` : 'no weight')
const day = d => new Date(d).toLocaleDateString('en-GB', { weekday: 'long' }), date = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
const when = d => { const n = Math.floor(days(new Date(d).setHours(0, 0, 0, 0), now())); return n <= 0 ? "today's" : n === 1 ? "yesterday's" : n < 7 ? `${day(d)}'s` : 'the last' }

// Everything goes through one queue, because each Hevy refresh token works only once.
let line = Promise.resolve()
const lock = f => (navigator.locks ? navigator.locks.request('armwise', f) : f())
function api(path, data) {
  const go = () => lock(async () => {
    let r; try { r = await fetch('/api/' + path, data ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-armwise': '1' }, body: JSON.stringify(data) } : {}) } catch { throw Error('You seem to be offline. Nothing was changed.') }
    const j = await r.json().catch(() => ({})); if (!r.ok) { const e = Error(j.error || 'Something went wrong. Nothing was changed.'); e.code = j.code; throw e } return j
  })
  return (line = line.then(go, go))
}
const store = () => 'armwise:' + me.id
function keep() { if (me?.id && s && !isRuth()) try { localStorage.setItem(store(), JSON.stringify(s)) } catch { trouble = 'This browser does not let Armwise save your answers. Private windows do this.' } }
function load() { try { const x = JSON.parse(localStorage.getItem(store())); return good(x) ? x : null } catch { return null } }
// A copy is a file, so anything could be in it. Only known exercises, plain numbers and short names are taken over.
const clean = x => {
  const exercises = x.exercises.map(e => { const k = EXERCISES.find(k => k.key === e.key); if (!k || !/^[\w-]{1,60}$/.test(e.id)) throw 0; return { key: k.key, name: k.name, id: e.id } })
  const things = x.things.slice(0, 30).map((t, i) => { if (!(+t.w > 0)) throw 0; return { id: /^[\w-]{1,40}$/.test(t.id) ? t.id : 'own' + i, name: String(t.name).slice(0, 60), w: +t.w, two: !!t.two, done: isNaN(Date.parse(t.done)) ? null : t.done } })
  return { ...x, exercises, things, arm: ['left', 'right', 'both'].includes(x.arm) ? x.arm : 'both', fresh: [], last: null, undo: null }
}
const good = x => x && x.v === 1 && UNITS[x.unit] && Array.isArray(x.exercises) && x.exercises.length && x.exercises.every(e => typeof x.plan?.[e.key]?.w === 'number') && Array.isArray(x.checks) && Array.isArray(x.log) && Array.isArray(x.things)
const all = () => (s.mode === 'me' ? real : sessions)

async function toHevy(n) {
  if (n.mode === 'ruth') return n
  const at = Date.now() + (n.ahead || 0) * DAY
  const r = await api('plan', { routine: n.routine || null, items: n.exercises.map(e => ({ id: e.id, kg: toKg(n.plan[e.key].w, n.unit), sets: setsFor(n, at), skip: n.plan[e.key].skip })) })
  return { ...n, routine: r.routine, missing: r.missing }
}
async function change(n, said, changes, extra = {}) {
  if (busy) return; busy = true; trouble = ''; ui.pick = null; draw()
  const old = structuredClone(s); delete old.undo
  try { n = await toHevy({ ...n, last: { said, changes, at: new Date(now()).toISOString(), ...extra } }); n.undo = old; s = n; keep() }
  catch (e) { trouble = e.message; if (e.code === 'missing') { s = { ...s, routine: null }; trouble = 'Your Armwise routine is no longer in Hevy. Press the same button again to make a new one.'; keep() } if (e.code === 'signed-out') me = { connected: false, lost: true } }
  busy = false; draw(); $('.said')?.focus({ preventScroll: true }); if (innerWidth < 900) scrollTo({ top: $('.today').offsetTop - 8, behavior: 'smooth' })
}
async function undo() {
  if (busy || !s.undo) return; busy = true; trouble = ''; draw()
  try { const o = { ...s.undo, routine: s.routine, last: { said: `Undone. The old weights are back in ${where()}.`, changes: [] } }; s = await toHevy(o); keep() } catch (e) { trouble = e.message }
  busy = false; draw()
}
const where = () => you('Hevy', "Ruth's workout")
function answer(kind, suspects = []) {
  const r = decide(s, all(), kind, suspects, now()), up = r.changes.filter(c => c.to > c.from && !c.wasSkip), down = r.changes.filter(c => c.to < c.from || (c.skip && !c.wasSkip))
  const list = a => a.map(c => c.name.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' and $1')
  const whose = you('Your', "Ruth's")
  const said = kind === 'calm' ? (up.length ? `Done. ${whose} next workout is ${W(s.step)} heavier${up.length < r.changes.filter(c => !c.skip).length ? ` for ${list(up)}` : ''}.` : r.changes.some(c => c.why.includes('One more session')) ? `Done. After one more good session, ${you('your', "Ruth's")} weights can go up.` : `Done. ${whose} weights stay the same this time.`)
    : down.length ? `Done. ${whose} next workout is lighter${down.length < r.changes.length ? ` for ${list(down)}` : ''}.` : `Done. ${whose} weights stay the same.`
  const before = s.things.filter(t => !t.done && reach(s, t) >= 1).map(t => t.id)
  r.state.fresh = r.state.things.filter(t => !t.done && reach(r.state, t) >= 1 && !before.includes(t.id)).map(t => t.id)
  change(r.state, said, r.changes)
}
function rest(lighter) {
  if (!lighter) { s = { ...s, rested: new Date(now()).toISOString(), last: null }; keep(); return draw() }
  const r = afterBreak(s, all(), now()); r.state.fresh = []; change(r.state, `Done. ${you('Your', "Ruth's")} next workout is lighter.`, r.changes)
}
// Only for Ruth and for people who are trying the app: time passes, and the workouts are made up.
function pass(n) {
  const t = now(); if (n === 7) { const a = session(s, t + 2 * DAY), b = session(s, t + 5 * DAY); sessions = [...sessions, a, b] }
  s = { ...s, ahead: (s.ahead || 0) + n + .001, last: null, undo: null, made: isRuth() ? undefined : sessions.slice(-40) }; keep(); draw(); scrollTo(0, isRuth() && !me?.connected ? $('.today').offsetTop - 12 : 0)
}

function view() {
  const x = all(), last = lastSession(s, x), asked = s.checks.at(-1), off = weeksOff(s, x, now()), openDays = s.open ? Math.floor(days(s.open, now())) : 0
  const act = [], put = h => act.push(h)
  if (trouble) put(`<p class="stop" role="alert">${esc(trouble)}</p>`)
  if (s.stopped) return put(`<div class="stop"><p class="ask">Stop training and call a doctor today.</p><p>Hot, red skin, a fever and more swelling can be signs of cellulitis, an infection that needs antibiotics. <a href="https://www.nhs.uk/conditions/lymphoedema/" target="_blank" rel="noopener">Read about it on the NHS website</a>.</p><div class="row noprint"><button data-do="cleared">A doctor said I can train again</button></div></div>`), act.join('')
  if (openDays >= 7) put(`<div class="stop"><p class="ask">Call ${you('your', "Ruth's")} lymphedema therapist.</p><p>${you('Your', "Ruth's")} arm got worse on ${date(s.open)}, and ${you("you haven't", "she hasn't")} said that it's calm again. In the trial, a therapist checked every change that lasted a week.</p></div>`)
  if (busy) put(`<p class="ask">${ui.wait || `Changing ${you('your workout in Hevy', "Ruth's workout")}`}</p>`)
  else if (ui.pick) put(`<p class="ask">Which exercise could it be?</p><p>Pick one or more. They get lighter, and the others stay.</p><div class="row">${s.exercises.filter(e => !s.plan[e.key].skip).map(e => `<button data-pick="${e.key}" aria-pressed="${ui.pick.includes(e.key)}">${e.name}</button>`).join('')}</div><div class="row" style="margin-top:16px"><button class="main" data-do="worse" ${ui.pick.length ? '' : 'disabled'}>Make them lighter</button><button data-do="unsure">I can't tell</button><button class="plain" data-do="back">Back</button></div>`)
  else if (s.last) {
    put(`<p class="said" tabindex="-1">${esc(s.last.said)}</p>`)
    const f = (s.fresh || []).map(id => s.things.find(t => t.id === id)).filter(Boolean); if (f.length && s.last.changes.length) put(`<p class="note">${you('You have', 'Ruth has')} now trained with the weight of ${f.map(t => esc(lower(t.name))).join(' and ')}.</p>`)
    if (s.missing?.length) put(`<p class="note">${s.exercises.filter(e => s.missing.includes(e.id)).map(e => e.name).join(' and ')} is no longer in your Hevy routine, so Armwise left it out.</p>`)
    put(`<div class="row noprint">${s.undo ? '<button data-do="undo">Undo</button>' : ''}${s.mode === 'me' ? '<a class="button" href="https://hevy.com/routines" target="_blank" rel="noopener">Open Hevy</a>' : `<button class="main" data-do="week">${you('Pretend a week has passed', 'Go to next week')}</button>`}</div>`)
  }
  else if (off) put(`<p class="ask">${you('You', 'Ruth')} last trained ${Math.floor(days(last ? last.start : s.started, now()))} days ago.</p><p>The published plan doesn't cover breaks. Armwise suggests ${W(s.step * off)} less, and then building up again.</p><div class="row"><button class="main" data-do="lighter">Go lighter</button><button data-do="same">Keep the weights</button></div>`)
  else if (last && (!asked || new Date(last.start) > new Date(asked.at))) put(`<p class="ask">How has ${you('your', "Ruth's")} arm been since ${when(last.start)} workout?</p><p>Compare it with how it usually feels. Is it heavier, tighter, more swollen or aching?</p><div class="row"><button class="main" data-do="calm">Calm</button><button data-do="pick">Worse</button></div>`)
  else if (s.open) put(`<p class="ask">Has ${you('your', "Ruth's")} arm calmed down?</p><div class="row"><button class="main" data-do="calm">Yes, it's calm</button><button data-do="pick">No, still worse</button></div>`)
  else put(`<p class="ask">${you('Your next workout is in Hevy.', "Ruth's next workout is ready.")}</p><p>${s.mode === 'me' ? 'Train with your Armwise routine, then come back and say how your arm feels.' : ''}</p><div class="row">${s.mode === 'me' ? '<a class="button main" href="https://hevy.com/routines" target="_blank" rel="noopener">Open Hevy</a><button data-do="look">I have trained</button>' : `<button class="main" data-do="week">${you('Pretend a week has passed', 'Go to next week')}</button>`}</div>`)
  const more = []
  if (!busy && !ui.pick) {
    if (s.mode === 'me' && !s.open && (s.last || !last || (asked && new Date(last.start) <= new Date(asked.at)))) more.push('<button class="plain" data-do="pick">My arm feels worse</button>')
    if (s.mode !== 'me' && !off) more.push(`<button class="plain" data-do="weeks">${you('Pretend I took two weeks off', 'Ruth takes two weeks off')}</button>`)
    more.push('<button class="plain" data-do="stop">Fever, or hot red skin</button>')
  }
  put(`<div class="row noprint" style="gap:4px 24px;margin-top:12px">${more.join('')}</div>`)
  return act.join('')
}
const lower = n => n.replace(/^(A|The|Her|His|My|Your|Our) /, m => m.toLowerCase())
function plan() {
  if (s.stopped) return ''
  const ch = s.last?.changes?.length ? Object.fromEntries(s.last.changes.map(c => [c.key, c])) : {}, sets = setsFor(s, now())
  return `<h2>${you('Your next workout in Hevy', "Ruth's next workout")}</h2><table><tbody>${s.exercises.map(e => { const p = s.plan[e.key], c = ch[e.key], moved = c && (c.from !== p.w || c.skip !== c.wasSkip); return `<tr><td>${e.name}<span class="why">${c ? esc(c.why) : p.skip ? 'Skipped until the arm is calm.' : `${sets} sets of 10`}</span></td><td style="text-align:right">${p.skip ? '<span class="w">skip</span>' : `${moved && c.from !== p.w ? `<span class="was">was ${+c.from.toFixed(2)}</span> &nbsp;` : ''}<span class="w ${moved ? 'new' : ''}" ${moved ? 'style="margin:0"' : ''}>${W(p.w)}</span>`}</td></tr>` }).join('')}</tbody></table>${isRuth() ? '' : '<p class="small soft" style="margin-top:12px">If Hevy still shows the old weights, open your list of routines there and wait a few seconds.</p>'}<p class="small soft" style="margin-top:12px">${you('The women in the trial wore a fitted sleeve while they lifted. Ask your therapist about yours.', 'Ruth wears the sleeve her therapist gave her.')}</p>`
}
function things() {
  const b = best(s)
  return `<h2>${you('Things you stopped lifting', 'Things Ruth stopped lifting')}</h2><ul class="things">${sorted().map(t => { const r = t.done ? 1 : reach(s, t), ok = r >= 1 && !s.open && !s.stopped
    const sub = t.done ? `<p class="done">${you('You', 'She')} lifted it on ${date(t.done)}.</p>` : `<p>About ${W(t.w)}${t.two ? ', in both arms' : ''}. ${ok ? `${you('You have', 'She has')} trained with that weight, and ${you('your', 'her')} arm stayed calm.` : s.open || s.stopped ? `Wait until ${you('your', 'her')} arm is calm.` : b ? `Calm so far with ${W(b.w)}${t.two ? ' in each hand' : ''}.` : ''}</p>${ok ? `<button class="hold noprint" data-hold="${esc(t.id)}"><i></i><span>Hold when ${you('you have', 'she has')} lifted it</span></button>` : ''}`
    return `<li><span class="thing" data-id="${esc(t.id)}" data-f="${Math.round(r * 100)}">${esc(t.name)}</span>${sub}</li>` }).join('') || `<li><p>You didn't pick anything. You can add things in <a href="#setup">your settings</a>.</p></li>`}</ul>`
}
// Things she lifted before today move to the end.
const sorted = () => { const old = t => t.done && days(t.done, now()) >= 1; return [...s.things.filter(t => !old(t)), ...s.things.filter(old)] }
const seen = {}
function fill() { document.querySelectorAll('.thing').forEach(e => { const k = s.mode + e.dataset.id, to = e.dataset.f + '%'; e.style.setProperty('--f', (seen[k] ?? 0) + '%'); requestAnimationFrame(() => requestAnimationFrame(() => { e.style.setProperty('--f', to); seen[k] = e.dataset.f })) }) }

function todayPage() {
  const hero = me?.connected && !isRuth() ? '' : `<section class="hero"><h1>Lift again after breast cancer, half a pound at a time</h1><p class="fact">The plan comes from <a href="/plan.html">a trial of 141 women with lymphedema</a>. Of those who lifted, 14% had a flare-up. Of those who didn't, 29% did.</p><div class="go">${ui.flash ? `<p class="note" style="margin-bottom:12px">${esc(ui.flash)}</p>` : ''}<p>Armwise sets the next weight in your Hevy routine. A weight goes up after two good sessions, and only if your arm stayed calm.</p><div class="row" style="margin-top:16px"><a class="button main" href="${me?.connected ? '#setup' : '/api/login'}">${me?.connected ? 'Set up my workout' : 'Connect Hevy'}</a><span class="soft small">Ruth, below, is made up. You can try it with her.</span></div></div></section>`
  const mode = s.mode === 'try' ? `<p class="note" style="margin-top:22px">You're trying Armwise. The workouts are made up, but the weights in your Hevy routine really change. <a href="#setup">Set it up for yourself</a></p>` : ''
  return `${hero}${mode}<div class="today"><section class="a" aria-live="polite">${view()}</section><section class="s">${things()}</section><section class="p">${plan()}</section></div>`
}

function chart(e) {
  const pts = s.log.map(l => ({ t: +new Date(l.at), w: l.plan[e.key] ?? null })), t0 = pts[0].t, t1 = Math.max(now(), t0 + 7 * DAY), top = Math.max(...pts.map(p => p.w || 0), s.step), X = t => 4 + 250 * (t - t0) / (t1 - t0), Y = w => 84 - 62 * (w || 0) / top
  let d = ''; pts.forEach((p, i) => { d += i ? `H${X(p.t).toFixed(1)}V${Y(p.w).toFixed(1)}` : `M${X(p.t)} ${Y(p.w)}` }); d += `H${X(t1)}`
  const bad = s.checks.filter(c => c.answer === 'worse' && (!c.suspects.length || c.suspects.includes(e.key)))
  return `<div><svg class="chart" viewBox="0 0 260 104" role="img" aria-label="${e.name}: from ${W(pts[0].w || 0)} to ${W(s.plan[e.key].w)}"><text class="n" x="4" y="12">${e.name}, ${s.plan[e.key].skip ? 'skipped' : W(s.plan[e.key].w)}</text><line x1="4" x2="254" y1="84" y2="84" stroke="#d9d8de"/><path d="${d}" fill="none" stroke="#17161a" stroke-width="3"/>${bad.map(c => `<circle cx="${X(+new Date(c.at))}" cy="84" r="6" fill="#a3230f"/>`).join('')}<text x="4" y="102">${date(t0)}</text><text x="254" y="102" text-anchor="end">${date(t1)}</text></svg></div>`
}
function recordPage() {
  const list = isRuth() ? s.sizes : sizes, side = s.arm === 'right' ? 'right' : 'left', bad = s.checks.filter(c => c.answer === 'worse').length, grown = list.length > 1 && s.arm !== 'both' ? armChange(list[0], list.at(-1), side).filter(x => x.check) : []
  const f = v => (v ? v + ' cm' : '')
  return `<div class="record"><div><h1>${you('Arm record', "Ruth's arm record")}</h1>${isRuth() ? '<p class="note" style="margin-top:14px">Ruth and her numbers are made up.</p>' : ''}<p style="margin-top:12px">${date(s.started)} to ${date(now())}. ${you('You', 'Ruth')} answered the arm question ${s.checks.length} ${s.checks.length === 1 ? 'time' : 'times'}, and the arm was worse ${bad === 0 ? 'none of those times' : bad === 1 ? 'once' : bad === 2 ? 'twice' : bad + ' times'}.${s.arm === 'both' ? ' Both arms were treated.' : ` The treated arm is the ${side} one.`}</p><div class="row noprint"><button class="main" data-do="print">Print for ${you('my', 'her')} therapist</button></div></div>
  <section><h2>Weights</h2><div class="multi">${s.exercises.map(chart).join('')}</div>${bad ? '<p class="small soft" style="margin-top:10px">A red dot is a day when the arm was worse.</p>' : ''}</section>
  <section><h2>Arm size</h2>${grown.length ? `<p class="stop">The ${side} arm measures ${Math.round(grown[0].arm * 100)}% more than the first time, and the other arm didn't grow with it. In the trial, a 5% rise was a reason to see a lymphedema therapist.</p>` : ''}${list.length ? `<table><thead><tr><th>Date</th><th>Left upper arm</th><th>Right upper arm</th><th>Left forearm</th><th>Right forearm</th></tr></thead><tbody>${list.map(m => `<tr><td>${date(m.date)}</td><td>${f(m.left_bicep_cm)}</td><td>${f(m.right_bicep_cm)}</td><td>${f(m.left_forearm_cm)}</td><td>${f(m.right_forearm_cm)}</td></tr>`).join('')}</tbody></table>` : '<p>No sizes yet. The trial measured both arms once a month.</p>'}
  ${isRuth() ? '' : `<form id="size" class="noprint" style="margin-top:22px"><h3>Add today's sizes</h3><p>Use a soft tape, always at the same two places on each arm.</p><div class="grid">${[['left_bicep_cm', 'Left upper arm, cm'], ['right_bicep_cm', 'Right upper arm, cm'], ['left_forearm_cm', 'Left forearm, cm'], ['right_forearm_cm', 'Right forearm, cm']].map(([k, t]) => `<label>${t}<input type="number" name="${k}" min="10" max="90" step="0.1" inputmode="decimal"></label>`).join('')}</div><label class="tick"><input type="checkbox" name="consent"><span>These sizes are health data. I agree that Armwise saves them in my Hevy body measurements.</span></label><button>Save in Hevy</button></form>`}</section>
  <section class="printonly"><p>Rule: up by ${W(s.step)} after two sessions with every set of ten, a week at the same weight and a calm arm. Lighter or skipped when the arm gets worse. Source: PAL trial, PMC2730488 and PMC5738921.</p></section>
  ${isRuth() ? '' : `<section class="noprint"><h2>Your data</h2><p>Your arm answers are saved only in this browser. Save a copy before you change your phone or clear the browser.</p><div class="row"><button data-do="copy">Save a copy</button><button data-do="open">Open a copy</button><button class="plain" data-do="forget">Delete my answers and disconnect</button></div><input type="file" id="file" accept="application/json" hidden></section>`}</div>`
}

function startDraft() {
  const old = isRuth() ? null : s
  draft = old ? { ok: old.mode === 'try' ? '' : 'yes', arm: old.arm, unit: old.unit, w: Object.fromEntries(old.exercises.map(e => [e.key, old.plan[e.key].w])), on: old.exercises.map(e => e.key), things: old.things.map(t => ({ ...t, on: true })), edit: old.mode === 'me' } : { ok: '', arm: '', unit: /^en-(US|GB)/.test(navigator.language) ? 'lb' : 'kg', w: {}, on: EXERCISES.map(e => e.key), things: THINGS.map(t => ({ ...t, w: null, on: true })) }
}
const tw = t => (t.w && typeof t.w !== 'object' ? t.w : THINGS.find(x => x.id === t.id)?.w[draft.unit] || 1), sw = k => draft.w[k] ?? UNITS[draft.unit].start
function setupPage() {
  if (!draft) startDraft(); const d = draft, u = UNITS[d.unit], opt = (n, v, t) => `<button type="button" data-set="${n}" data-v="${v}" aria-pressed="${d[n] === v}">${t}</button>`
  const ready = (d.ok === 'yes' || d.ok === 'try') && d.arm && d.on.length
  return `<div class="set"><h1>${d.edit ? 'Settings' : 'Set up your workout'}</h1>${trouble ? `<p class="stop" role="alert">${esc(trouble)}</p>` : ''}
  <fieldset><legend>Has your doctor or therapist said you can lift weights?</legend><div class="row">${opt('ok', 'yes', 'Yes')}${opt('ok', 'no', 'Not yet')}${d.edit ? '' : opt('ok', 'try', "I'm only trying the app")}</div>${d.ok === 'no' ? '<p class="note" style="margin-top:14px">Please ask them first. <a href="/plan.html">This page explains the plan</a>, and you can print it and take it with you.</p>' : d.ok === 'try' ? '<p class="note" style="margin-top:14px">You get made-up workouts and a button that skips a week. One routine called Armwise is added to your Hevy, and its weights really change.</p>' : ''}</fieldset>
  <fieldset><legend>Which arm was treated?</legend><div class="row">${opt('arm', 'left', 'Left')}${opt('arm', 'right', 'Right')}${opt('arm', 'both', 'Both')}</div></fieldset>
  <fieldset><legend>Starting weights</legend><p>The trial started everyone with 1 lb${d.unit === 'kg' ? ' (0.45 kg)' : ''} or no weight. Change this only if your therapist agreed on something else.</p>${d.edit ? '' : `<div class="row" style="margin-bottom:12px">${opt('unit', 'lb', 'Pounds')}${opt('unit', 'kg', 'Kilograms')}</div>`}<table><tbody>${EXERCISES.map(e => { const on = d.on.includes(e.key); return `<tr><td><label class="tick" style="padding:0"><input type="checkbox" data-on="${e.key}" ${on ? 'checked' : ''}><span>${e.name}</span></label></td><td style="text-align:right">${on ? `<span class="step"><button type="button" data-w="${e.key}" data-by="-1" aria-label="${e.name} lighter">−</button><output class="w">${W(sw(e.key), d.unit)}</output><button type="button" data-w="${e.key}" data-by="1" aria-label="${e.name} heavier">+</button></span>` : ''}</td></tr>` }).join('')}</tbody></table><p class="small soft" style="margin-top:12px">Weights go up ${W(u.step, d.unit)} at a time. Small wrist weights fill the gap between two dumbbells.</p></fieldset>
  <fieldset><legend>What have you stopped lifting?</legend><p>The weights are guesses. Put yours on a kitchen scale if you can.</p><table><tbody>${d.things.map((t, i) => `<tr><td><label class="tick" style="padding:0"><input type="checkbox" data-thing="${i}" ${t.on ? 'checked' : ''}><span>${esc(t.name)}${t.two ? '<span class="why">in both arms</span>' : ''}</span></label></td><td style="text-align:right;width:150px"><label><span hidden>Weight of ${esc(t.name)}</span><input type="number" data-tw="${i}" min="0.1" max="200" step="any" inputmode="decimal" value="${tw(t)}" aria-label="Weight of ${esc(t.name)} in ${d.unit}"></label></td></tr>`).join('')}</tbody></table><div class="grid" style="margin-top:16px;align-items:end"><label>Something else<input type="text" id="tn" maxlength="28" placeholder="My guitar case"></label><label>Its weight in ${d.unit}<input type="number" id="tv" min="0.1" max="200" step="any" inputmode="decimal"></label><button type="button" data-do="addthing" style="justify-content:center">Add</button></div><label class="tick"><input type="checkbox" id="tt"><span>I lift it with both arms</span></label></fieldset>
  <div class="row"><button class="main" data-do="begin" ${ready && !busy ? '' : 'disabled'}>${busy ? 'Working on it' : d.edit ? 'Save' : 'Put this workout in Hevy'}</button>${d.edit ? '<a class="button" href="#today">Cancel</a>' : ''}${ready ? '' : '<span class="soft small">Answer the first two questions to go on.</span>'}</div></div>`
}
async function begin() {
  if (busy) return; busy = true; trouble = ''; draw(); const d = draft
  try {
    const chosen = d.things.filter(t => t.on).map(t => ({ id: t.id, name: t.name, w: tw(t), two: !!t.two, done: t.done || null }))
    let ids = Object.fromEntries((isRuth() ? [] : s.exercises).map(e => [e.key, e.id]))
    if (d.on.some(k => !ids[k])) { const list = (await api('exercises')).exercises; for (const e of EXERCISES) ids[e.key] ||= e.find.map(n => list.find(x => x.title.toLowerCase() === n.toLowerCase())).find(Boolean)?.id }
    const exs = EXERCISES.filter(e => d.on.includes(e.key) && ids[e.key]).map(e => ({ key: e.key, name: e.name, id: ids[e.key] })); if (!exs.length) throw Error('Hevy does not have these exercises. Nothing was changed.')
    let n
    if (d.edit) {
      n = structuredClone(s); delete n.undo; const t = new Date(now()).toISOString()
      for (const e of exs) { const p = n.plan[e.key], w = sw(e.key); if (!p) n.plan[e.key] = { w, since: t, calm: null, skip: false }; else if (p.w !== w) n.plan[e.key] = { ...p, w, since: t, calm: p.calm === null ? null : Math.min(p.calm, w) } }
      n = { ...n, exercises: exs, arm: d.arm, things: chosen }; n.log = [...n.log, { at: t, plan: Object.fromEntries(exs.map(e => [e.key, n.plan[e.key].skip ? null : n.plan[e.key].w])) }]
    } else {
      const old = await api('routine')
      n = fresh({ exercises: exs, unit: d.unit, now: Date.now(), weights: Object.fromEntries(exs.map(e => [e.key, sw(e.key)])), mode: d.ok === 'try' ? 'try' : 'me', arm: d.arm, things: chosen, routine: old.routine }); sessions = []
    }
    n = await toHevy(n); n.last = null; s = n; if (n.missing?.length) s.last = { said: 'Your settings are saved.', changes: [] }; draft = null; keep(); busy = false; location.hash = '#today'; if (location.hash === '#today') draw()
  } catch (e) { busy = false; trouble = e.message; if (e.code === 'missing' && s.routine) { s.routine = null; trouble = 'Your Armwise routine is no longer in Hevy. Press the button again to make a new one.' } draw(); scrollTo(0, 0) }
}

const page = () => (location.hash.slice(1) || 'today')
function draw() {
  if (!s) return; const p = page(); document.querySelectorAll('nav a').forEach(a => a.toggleAttribute('aria-current', a.hash === '#' + p)); document.querySelectorAll('nav a[aria-current]').forEach(a => a.setAttribute('aria-current', 'page'))
  $('#who').innerHTML = me?.connected ? `<span class="name">${esc(me.name)}</span><a href="#setup">${isRuth() ? 'Set up' : 'Settings'}</a>` : `<a href="/api/login">Connect</a>`
  main.innerHTML = p === 'setup' && me?.connected ? setupPage() : p === 'record' ? recordPage() : todayPage(); fill()
}
function say(t, b) { $('#msg')?.remove(); const e = document.createElement('div'); e.id = 'msg'; e.setAttribute('role', 'status'); e.textContent = t; if (b) { const x = document.createElement('button'); x.className = 'plain'; x.textContent = b[0]; x.onclick = () => { b[1](); e.remove() }; e.append(x) } document.body.append(e); setTimeout(() => e.remove(), 7000) }
async function refresh() { if (!s || s.mode !== 'me') return; try { real = (await api('workouts?since=' + encodeURIComponent(s.started))).workouts; trouble = '' } catch (e) { trouble = e.message; if (e.code === 'signed-out') me = { connected: false, lost: true } } }

const does = {
  calm: () => answer('calm'), pick: () => { ui.pick = []; draw() }, back: () => { ui.pick = null; draw() }, worse: () => answer('worse', ui.pick), unsure: () => answer('worse', []), undo, week: () => pass(7), weeks: () => pass(14),
  lighter: () => rest(true), same: () => rest(false), stop: () => { s = { ...s, stopped: new Date(now()).toISOString(), last: null, undo: null }; keep(); draw() }, cleared: () => { s = { ...s, stopped: null }; keep(); draw() },
  look: async () => { busy = true; ui.wait = 'Reading your workouts in Hevy'; draw(); await refresh(); busy = false; ui.wait = ''; draw(); const l = lastSession(s, real), a = s.checks.at(-1); if (!trouble && (!l || (a && new Date(l.start) <= new Date(a.at)))) say('Hevy has no new workout with these exercises yet. Finish it in Hevy, then press again.') },
  print: () => print(), begin, copy: () => { const { undo, ...o } = s, a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(o)], { type: 'application/json' })); a.download = 'armwise-copy.json'; a.click(); URL.revokeObjectURL(a.href) },
  open: () => $('#file').click(),
  addthing: () => { const n = $('#tn').value.trim(), w = parseFloat($('#tv').value); if (!n || !(w > 0 && w <= 200)) return say('Please write a name and a weight.'); draft.things.push({ id: 'own' + Date.now(), name: n, w, two: $('#tt').checked, on: true }); draw() },
  forget: () => { if (!ui.sure) { ui.sure = true; const b = $('[data-do=forget]'); b.textContent = 'Press again to delete them. This cannot be undone.'; return } ui.sure = false; const k = store(); api('logout', {}).catch(() => {}).then(() => { localStorage.removeItem(k); me = { connected: false }; start(); location.hash = '#today'; say('Deleted. The Armwise routine is still in Hevy, and you can delete it there.') }) },
}
document.addEventListener('click', e => {
  const b = e.target.closest('button,[data-do]'); if (!b || b.disabled) return; if (!b.closest('#msg')) $('#msg')?.remove(); const d = b.dataset
  if (d.do) does[d.do]?.(); else if (d.pick) { ui.pick = ui.pick.includes(d.pick) ? ui.pick.filter(x => x !== d.pick) : [...ui.pick, d.pick]; draw(); $(`[data-pick=${d.pick}]`)?.focus() }
  else if (d.set) { draft[d.set] = d.v; if (d.set === 'unit') { draft.w = {}; draft.things = draft.things.map(t => (THINGS.some(x => x.id === t.id) ? { ...t, w: null } : t)) } const y = scrollY; draw(); scrollTo(0, y); $(`[data-set=${d.set}][data-v=${d.v}]`)?.focus() }
  else if (d.w) { const u = UNITS[draft.unit]; draft.w[d.w] = Math.min(draft.unit === 'lb' ? 60 : 27, Math.max(0, sw(d.w) + u.step * d.by)); const y = scrollY; draw(); scrollTo(0, y); $(`[data-w=${d.w}][data-by="${d.by}"]`)?.focus() }
})
document.addEventListener('change', async e => {
  const d = e.target.dataset, y = scrollY
  if (d.on) { draft.on = e.target.checked ? [...draft.on, d.on] : draft.on.filter(x => x !== d.on); draw(); scrollTo(0, y) } else if (d.thing) draft.things[d.thing].on = e.target.checked
  else if (d.tw) { const v = parseFloat(e.target.value); if (v > 0 && v <= 200) draft.things[d.tw].w = v; else e.target.value = tw(draft.things[d.tw]) }
  else if (e.target.id === 'file') { try { const x = JSON.parse(await e.target.files[0].text()); if (!good(x) || x.mode === 'ruth') throw 0; s = clean(x); keep(); await refresh(); draw(); say('Your copy is open.') } catch { say('This file is not a copy from Armwise.') } }
})
document.addEventListener('submit', async e => {
  e.preventDefault(); if (e.target.id !== 'size' || busy) return; const f = new FormData(e.target), v = {}; for (const [k, x] of f) if (k !== 'consent' && x) v[k] = parseFloat(x)
  if (!Object.keys(v).length) return say('Please fill in at least one size.'); if (!f.get('consent')) return say('Please tick the box first, so that Armwise may save the sizes.')
  const b = e.target.querySelector('button'); b.disabled = true; busy = true
  try { const t = new Date(); await api('arm', { date: `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`, consent: true, ...v }); await loadSizes(); draw(); say('Saved in your Hevy body measurements.') } catch (x) { say(x.message); b.disabled = false }
  busy = false
})
// She confirms with a short press, so that a thing is never marked by accident.
let timer; const off = () => { clearTimeout(timer); document.querySelectorAll('.hold.on').forEach(b => b.classList.remove('on')) }
function on(b) { off(); b.classList.add('on'); timer = setTimeout(() => { const id = b.dataset.hold, t = s.things.find(x => x.id === id); t.done = new Date(now()).toISOString(); keep(); navigator.vibrate?.(30); draw(); say(`${you('You', 'Ruth')} lifted ${lower(t.name)}.`, ['Undo', () => { const z = s.things.find(x => x.id === id); if (z) z.done = null; keep(); draw() }]) }, 800) }
document.addEventListener('pointerdown', e => { const b = e.target.closest('.hold'); if (b) on(b) }); for (const x of ['pointerup', 'pointercancel']) document.addEventListener(x, off); document.addEventListener('contextmenu', e => { if (e.target.closest('.hold')) e.preventDefault() })
document.addEventListener('keydown', e => { const b = e.target.closest?.('.hold'); if (b && !e.repeat && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); on(b) } }); document.addEventListener('keyup', off)
const loadSizes = async () => { try { sizes = (await api('arm')).sizes.sort((a, b) => a.date.localeCompare(b.date)) } catch (e) { trouble = e.message } }
addEventListener('hashchange', async () => { if (page() !== 'setup') draft = null; ui.pick = null; ui.sure = false; draw(); scrollTo(0, 0); if (page() === 'record' && me?.connected && !isRuth()) { await loadSizes(); draw() } })
document.addEventListener('visibilitychange', async () => { if (!document.hidden && s?.mode === 'me' && page() === 'today' && !ui.pick && !busy) { await refresh(); if (!s.last || lastSession(s, real) && new Date(lastSession(s, real).start) > new Date(s.last.at)) { s.last = null } draw() } })

function start() {
  const kept = me?.connected && load()
  if (kept) { s = kept; sessions = s.made || []; if (s.mode === 'me' && s.last && days(s.last.at, Date.now()) > .5) s.last = null } else { const r = ruth(Date.now()); s = r.s; sessions = r.sessions } draw()
}
const FLASH = { 'old-link': 'That sign-in link was old. Please connect again.', declined: 'Hevy was not connected. Nothing was changed.', 'not-connected': 'Hevy did not accept the sign-in. Please try again.', 'setup-missing': 'This copy of Armwise has no Hevy keys yet, so only Ruth works.' }
const from = location.hash.slice(1); if (FLASH[from]) { ui.flash = FLASH[from]; history.replaceState(null, '', '/') }
start(); api('me').catch(() => null).then(async r => {
  me = r || { connected: false }; if (from === 'connected') history.replaceState(null, '', '/#' + (me.connected && !load() ? 'setup' : 'today'))
  if (me.connected || r) start(); if (s.mode === 'me') { await refresh(); if (page() === 'record') await loadSizes(); if (s.last && lastSession(s, real) && new Date(lastSession(s, real).start) > new Date(s.last.at)) s.last = null; draw() }
})
