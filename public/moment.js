// She lifted something at home. This plays her way there, from the first weight to this one.
import { art } from './things.js'
// One step for each change of weight, ending where the thing was first reached. A lighter week stays in it.
export function way(log, target) {
  const all = log.map(l => ({ at: l.at, w: Math.max(0, ...Object.values(l.plan).filter(v => typeof v === 'number')) }))
  const end = all.findIndex(x => x.w >= target - 1e-6), l = end < 0 ? all : all.slice(0, end + 1)
  return l.filter((x, i) => !i || x.w !== l[i - 1].w)
}
export function moment({ log, target, things, title, text, date, unit, calm, closed }) {
  const steps = way(log, target), box = document.createElement('dialog'), top = Math.max(target, ...steps.map(x => x.w))
  box.className = 'moment'; box.setAttribute('aria-labelledby', 'did')
  box.innerHTML = `<div class="level"></div><div class="mid"><div class="tellit"><p class="run" aria-hidden="true"><span></span><b></b></p><div class="did"><h2 id="did"></h2><p></p></div></div><ul class="path" aria-hidden="true">${things.map(t => `<li><span class="pic">${art(t.id)}</span></li>`).join('')}</ul></div><div class="row"><button class="main">Done</button></div>`
  const q = x => box.querySelector(x), pics = [...box.querySelectorAll('.path li')]; q('h2').textContent = title; q('.did p').textContent = text
  let seen = 0, timer
  const show = x => { q('.run span').textContent = date(x.at); q('.run b').textContent = `${+x.w.toFixed(2)} ${unit}`; seen = Math.max(seen, x.w); pics.forEach((p, i) => p.classList.toggle('has', things[i].w <= seen + 1e-6)); q('.level').style.transform = `scaleY(${(x.w / top * .55).toFixed(3)})` }
  const finish = () => { pics.forEach(p => p.classList.add('has')); q('.level').style.transform = ''; box.classList.add('over'); navigator.vibrate?.(60) }
  const beat = Math.min(420, 4600 / steps.length); let i = 0
  const next = () => { if (i < steps.length) { show(steps[i++]); timer = setTimeout(next, i === 1 ? 900 : beat) } else timer = setTimeout(finish, 350) }
  box.addEventListener('close', () => { clearTimeout(timer); box.remove(); closed?.() }); q('button').onclick = () => box.close()
  document.body.append(box); box.showModal(); q('button').focus({ preventScroll: true }); calm ? finish() : next()
}
