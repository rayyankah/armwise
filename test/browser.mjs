// npm run browser: uses the app in Chrome like a person, on a laptop and on a phone. Nothing is sent to Hevy.
import assert from 'node:assert/strict'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { chrome } from './chrome.mjs'
const PORT = 3190, U = `http://localhost:${PORT}`, srv = spawn(process.execPath, [fileURLToPath(new URL('../dev.mjs', import.meta.url))], { env: { ...process.env, PORT }, stdio: 'ignore' }); let bad = 0
for (let i = 0; i < 40; i++) { try { await fetch(U); break } catch { await new Promise(ok => setTimeout(ok, 150)) } }
const SCENES = { week: [['Same as usual'], 'half a pound heavier', '5 of 5'], worse: [['Worse', 'Curl', 'Make it lighter'], 'Curl gets lighter', '1 of 5'], fever: [['What if she gets'], 'call a doctor today', 'Nothing was sent'], once: [['Same as usual'], 'stay the same', 'No weight was changed'], limit: [['Same as usual'], 'stay the same', 'No weight was changed'] }
async function person(name, w, h, port) {
  const b = await chrome({ w, h, port }), ok = async (what, f) => { try { await f(); console.log('ok     ', name + ':', what) } catch (e) { bad++; console.log('FAILED ', name + ':', what, '\n        ', e.message.slice(0, 300)) } }
  const press = (t, doc = 'document') => b.until(`(()=>{const e=[...${doc}.querySelectorAll('button,summary')].find(e=>e.innerText.trim().startsWith(${JSON.stringify(t)})&&!e.closest('[inert]')&&!e.disabled&&e.getClientRects().length);if(!e)return false;e.click();return true})()`)
  const fits = async () => assert.ok(await b.js('return document.documentElement.scrollWidth<=innerWidth+1'), 'The page is wider than the screen.'), says = t => b.until(`document.body.innerText.includes(${JSON.stringify(t)})`)
  try {
    for (const [scene, [presses, app, hevy]] of Object.entries(SCENES)) await ok(`judges' page, ${scene}`, async () => {
      if (scene === 'week') await b.go(U + '/judges', "document.querySelector('.hevy table')"); else { await b.js(`document.querySelector('[data-scene=${scene}]').click()`); await b.until("document.querySelector('.hevy').innerText.includes('Waiting')") }
      const frame = "document.querySelector('iframe').contentDocument"; await b.until(`${frame}.querySelector('.card button')`); for (const p of presses) await press(p, frame)
      await b.until(`${frame}.querySelector('.card').innerText.includes(${JSON.stringify(app)})`); await b.until(`document.querySelector('.hevy').innerText.includes(${JSON.stringify(hevy)})`); await fits() })
    await ok('the attacks run in the browser', async () => { await press('Run the attacks'); await says('None of the 20 got through.') })
    await ok('a therapist sets a limit, and it holds', async () => {
      await b.go(U + '/limit', "document.querySelector('#code svg')"); await press('Pounds'); await press('−'); const l = await b.js("return document.querySelector('#w').textContent"); assert.equal(l, '4.5 lb'); await fits()
      await b.go(U + '/#limit=4.5lb', "document.querySelector('.setup')"); await says('Your therapist set a limit of 4.5 lb.'); await press('Try it with Ruth'); await b.until("document.querySelector('.card')?.innerText.includes('4.5 lb')"); await says('Above her limit') })
    await ok('a broken limit link is refused', async () => { await b.go(U + '/#limit=9999lb', "document.querySelector('#main')"); await says('This link has no weight in it.') })
    await ok('a whole workout with Ruth, too heavy, then the next day', async () => {
      await b.go(U + '/', "document.querySelector('.card')"); await b.js('sessionStorage.clear();localStorage.clear()'); await b.go(U + '/', "document.querySelector('.card')")
      await press('Start the workout'); await press("I'm warm"); await fits(); await press('Start'); await b.until("document.querySelector('[data-n]')?.innerText==='1'", 12000); await press('Too heavy'); await says('5 lb was too heavy.'); await says('4.5 lb')
      await press('Skip to the end'); await b.until("document.querySelector('.ended')&&/lifted the weight of/.test(document.querySelector('.sum').innerText)")
      // A tilted piece has empty corners that may reach a few pixels past the edge.
      await b.until("(()=>{const s=document.querySelector('.sum').getBoundingClientRect(),l=[...document.querySelectorAll('.wall i')];return l.length===120&&l.every(e=>{const r=e.getBoundingClientRect();return e.classList.contains('on')&&r.top>=s.bottom&&r.bottom<=innerHeight+8&&r.left>=-8&&r.right<=innerWidth+8})})()")
      await press('Done'); await press('Go to the next day'); await press('Same as usual'); await b.until("/heavier|stay the same/.test(document.querySelector('.card').innerText)"); await fits() })
    for (const p of ['/plan.html', '/privacy.html']) await ok(p, async () => { await b.go(U + p, "document.querySelector('h1')"); await fits() })
    await ok('no errors in the page', async () => assert.deepEqual(b.errors, []))
  } finally { await b.close() }
}
await Promise.all([person('laptop', 1360, 700, 9451), person('phone', 375, 740, 9452)]).catch(e => { bad++; console.log(e.message) })
srv.kill(); console.log(bad ? `${bad} failed.` : 'Everything worked.'); process.exitCode = bad ? 1 : 0
