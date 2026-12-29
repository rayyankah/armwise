// Drives a headless Chrome over its debugging port. It needs no packages. CHROME can hold the path of the browser.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'
const wait = ms => new Promise(ok => setTimeout(ok, ms)), PLACES = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium']
export async function chrome({ w, h, port }) {
  const exe = PLACES.find(p => p && fs.existsSync(p)); if (!exe) throw new Error('Set CHROME to the path of your Chrome.')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'armwise-')), p = spawn(exe, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', '--mute-audio', '--disable-extensions', 'about:blank'], { stdio: 'ignore' })
  let page; for (let i = 0; i < 80 && !page; i++) { await wait(250); try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page') } catch {} }
  if (!page) { p.kill(); throw new Error('Chrome did not start.') }
  const ws = new WebSocket(page.webSocketDebuggerUrl), open = new Map(), errors = []; let id = 0; await new Promise(ok => { ws.onopen = ok })
  ws.onmessage = m => { const j = JSON.parse(m.data), o = open.get(j.id); if (o) { open.delete(j.id); j.error ? o[1](new Error(j.error.message)) : o[0](j.result) } else if (j.method === 'Runtime.exceptionThrown') errors.push(j.params.exceptionDetails.exception?.description || j.params.exceptionDetails.text) }
  const send = (method, params = {}) => new Promise((ok, no) => { open.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params })) })
  await send('Page.enable'); await send('Runtime.enable'); await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 700 })
  const js = async code => { const r = await send('Runtime.evaluate', { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'The page threw an error.'); return r.result.value }
  const until = async (test, most = 9000) => { const t = Date.now(); for (;;) { try { if (await js(`return !!(${test})`)) return } catch {} if (Date.now() - t > most) throw new Error('This never happened: ' + test); await wait(80) } }
  return { send, js, until, wait, errors, go: async (url, ready) => { await send('Page.navigate', { url: 'about:blank' }); await send('Page.navigate', { url }); await until(ready) }, close: async () => { try { await send('Browser.close') } catch {} p.kill(); await wait(400); try { fs.rmSync(dir, { recursive: true, force: true }) } catch {} } }
}
