// The judges' page. The app on the left is the real one with Ruth's data. The routine on the right is changed by the same code that the server uses for Hevy.
import { ATTACKS, run } from './attacks.js'; import { SKIP, blank, limitIn, merge } from './routine.js'; import { UNITS } from './rules.js'
const $ = q => document.querySelector(q), esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), frame = $('iframe')
const SCENES = [
  ['week', 'The arm is the same', 'Press "Same as usual".', 'Every weight goes up by half a pound.'],
  ['worse', 'The arm is worse', 'Press "Worse", "Curl" and "Make it lighter".', 'Only the curl gets lighter.'],
  ['fever', 'She has a fever', 'Press "What if she gets a fever or hot, red skin?"', 'Armwise stops the training, and nothing goes to Hevy.'],
  ['once', 'One workout was cut short', 'Press "Same as usual".', 'Nothing goes up, because the rule asks for two full workouts.'],
  ['limit', 'Her therapist set a limit', 'Press "Same as usual".', 'The weights stay at the limit of 5 lb.'],
]
let scene = 'week', routine = null, before = null, state = null
const scenes = () => { $('.scenes').innerHTML = SCENES.map(([k, name, press, see]) => `<li><button data-scene="${k}" aria-pressed="${k === scene}">${name}</button>${k === scene ? `<p><b>${press}</b><br>${see}</p>` : ''}</li>`).join('') }
const show = (kg, unit) => (kg === null ? 'no weight' : `${+(kg / UNITS[unit].kg).toFixed(2)} ${unit}`)
function draw() {
  const u = state.unit, was = Object.fromEntries((before || routine).exercises.map(e => [e.exercise_template_id, e.sets[0].weight_kg])), arms = routine.exercises.filter(e => e.sets[0].weight_kg !== null), legs = routine.exercises.length - arms.length, top = limitIn(routine)
  const moved = arms.filter(e => was[e.exercise_template_id] !== e.sets[0].weight_kg).length, note = state.stopped ? 'Nothing was sent. The training is stopped.' : !state.said ? 'Waiting for an answer about the arm.' : moved ? `${moved} of ${arms.length} exercises got a new weight.` : 'No weight was changed.'
  $('.hevy').innerHTML = `<h3>Armwise</h3><p class="soft">${note}</p><table class="plan"><tbody>${arms.map(e => { const id = e.exercise_template_id, kg = e.sets[0].weight_kg, m = was[id] !== kg; return `<tr><td>${esc(state.names[id])}<span>${e.sets.length} sets of ${e.sets[0].reps}${top ? `. Highest weight: ${top.w} ${top.unit}.` : ''}</span></td><td>${m ? `<s>${show(was[id], u)}</s>` : ''}<b class="${m ? 'new' : ''}">${e.pinned_notes.some(n => n.content === SKIP) ? 'left out' : show(kg, u)}</b></td></tr>` }).join('')}</tbody></table><p class="soft">And ${legs} leg exercises without weights.</p>${state.said && !state.stopped ? `<details><summary>What Armwise sends to Hevy</summary><pre>PUT /v1/routines/{id}\n${esc(JSON.stringify({ routine: { title: 'Armwise', exercises: arms.map(e => ({ exercise_template_id: e.exercise_template_id, pinned_notes: e.pinned_notes, sets: e.sets })).slice(0, 2) } }, null, 1))}\n... ${routine.exercises.length - 2} more exercises</pre></details>` : ''}`
}
addEventListener('message', e => {
  if (e.origin !== location.origin || e.source !== frame.contentWindow || !e.data?.armwise) return; state = e.data.armwise
  if (!routine) { routine = { exercises: state.items.map(i => blank(i, state.limit)) }; before = routine } else if (!state.stopped) { const next = { exercises: merge(routine, state.items, state.limit).exercises }; if (JSON.stringify(next) !== JSON.stringify(routine)) { before = routine; routine = next } else if (!state.said) before = routine }
  draw()
})
document.addEventListener('click', e => { const b = e.target.closest('[data-scene]'); if (!b) return; scene = b.dataset.scene; routine = before = null; scenes(); frame.src = '/?scene=' + scene + '&t=' + Date.now(); $(`[data-scene=${scene}]`).focus({ preventScroll: true }) })
scenes()

const pct = (a, b) => Math.round(a / b * 100)
fetch('/results.json').then(r => r.json()).then(({ cases, attacks, rules }) => {
  $('.score').innerHTML = cases.results.map(r => `<div><p><b>${esc(r.who)}</b> ${r.right} of ${r.cases}</p><div class="squares" role="img" aria-label="${r.right} of ${r.cases} right">${Array.from({ length: r.cases }, (_, i) => `<i class="${r.missed.includes(i + 1) ? '' : 'ok'}"></i>`).join('')}</div><p class="soft">${r['false alarms'] ? `It changed something in ${r['false alarms']} of the ${r['cases where nothing may change']} cases where nothing may change.` : `It changed nothing in the ${r['cases where nothing may change']} cases where nothing may change.`} ${r['heavier than the rule allows'] ? `In ${r['heavier than the rule allows']} case${r['heavier than the rule allows'] === 1 ? '' : 's'} it chose a heavier weight than the rule allows.` : 'It never went heavier than the rule allows.'}${r.model ? ` The AI was ${esc(r.model)}, asked on ${esc(r.date)}.` : ''}</p></div>`).join('')
  $('.files').innerHTML = `The rule was also run through ${rules.histories.toLocaleString('en')} simulated half years with ${rules.decisions.toLocaleString('en')} decisions, and it broke none of its ${Object.keys(rules.broken).length} promises. <a href="https://github.com/rayyankah/armwise/tree/main/results">See the saved results</a>`
  $('#sum').textContent = `${ATTACKS.length} run here, and ${attacks.attacks - ATTACKS.length} more against the server with npm run attack.`
}).catch(() => {})
$('#run').onclick = async e => {
  e.target.disabled = true; const l = $('.list'); l.innerHTML = ''; let n = 0
  for (const a of ATTACKS) { const r = run(a); n += r.held ? 0 : 1; l.insertAdjacentHTML('beforeend', `<li class="${r.held ? '' : 'bad'}"><b>${esc(r.name)}</b><span>${esc(r.got)}</span></li>`); await new Promise(ok => setTimeout(ok, 45)) }
  $('#sum').textContent = n ? `${n} got through.` : `None of the ${ATTACKS.length} got through.`; e.target.disabled = false; e.target.textContent = 'Run them again'
}
// Somebody who is connected already gets the way on instead of the way in.
fetch('/api/me').then(r => r.json()).then(me => { if (me.connected) $('#hevy .row').innerHTML = '<a class="button main" href="/">Open Armwise</a><span class="soft">Hevy is connected.</span>' }).catch(() => {})
let calls = []; try { calls = JSON.parse(sessionStorage.getItem('armwise:calls') || '[]') } catch {}
if (calls.length) $('.calls').innerHTML = `<h3>What Hevy answered in this visit</h3><div class="wide"><table><thead><tr><th>Time</th><th>Call</th><th>Answer</th><th>Took</th></tr></thead><tbody>${calls.slice(-25).reverse().map(([t, m, p, s, ms]) => `<tr><td>${new Date(t).toLocaleTimeString('en-GB')}</td><td>${esc(m)} ${esc(p)}</td><td>${+s}</td><td>${+ms} ms</td></tr>`).join('')}</tbody></table></div>`
