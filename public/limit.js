// The therapist's side. Nothing is sent anywhere: the limit is written into the link itself, behind the #, which browsers don't send to a server.
import qrcode from './qrcode.js'; import { UNITS } from './rules.js'; import { MOST } from './copy.js'
const $ = q => document.querySelector(q), START = { lb: 5, kg: 2.5 }; let unit = /^en-(US|GB)/.test(navigator.language) ? 'lb' : 'kg', w = START[unit], none = false
const link = () => `${location.origin}/#limit=${none ? 'none' : w + unit}`
function draw() {
  $('#w').textContent = none ? 'No limit' : `${w} ${unit}`; document.querySelectorAll('[data-unit]').forEach(b => b.setAttribute('aria-pressed', !none && b.dataset.unit === unit)); $('[data-none]').setAttribute('aria-pressed', none)
  const q = qrcode(0, 'M'); q.addData(link()); q.make(); const n = q.getModuleCount(); let d = ''
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`
  $('#code').innerHTML = `<svg viewBox="-3 -3 ${n + 6} ${n + 6}" shape-rendering="crispEdges"><path fill="#fff" d="M-3-3h${n + 6}v${n + 6}h-${n + 6}z"/><path fill="#17161a" d="${d}"/></svg>`; $('#copy').textContent = 'Copy the link'
}
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return
  if (b.dataset.by) { none = false; w = Math.min(MOST[unit], Math.max(UNITS[unit].step, w + UNITS[unit].step * b.dataset.by)) } else if (b.dataset.unit) { none = false; if (unit !== b.dataset.unit) { unit = b.dataset.unit; w = START[unit] } } else if ('none' in b.dataset) none = true
  if (b.id === 'copy') { try { await navigator.clipboard.writeText(link()); b.textContent = 'Copied' } catch { b.insertAdjacentHTML('afterend', '<input readonly aria-label="The link">'); const i = b.nextElementSibling; i.value = link(); i.select() } return }
  draw()
})
draw()
