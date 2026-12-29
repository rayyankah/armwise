// npm run attack: tries every way we know to get a weight that the rule doesn't allow, or to reach somebody's Hevy. It fails when one gets through.
import fs from 'node:fs'; import http from 'node:http'; import { ATTACKS, run } from '../public/attacks.js'
process.env.HEVY_CLIENT_ID = 'attack'; process.env.HEVY_CLIENT_SECRET = 'attack-secret'; process.env.HEVY_REDIRECT_URI = 'http://localhost/oauth/callback'
const { handle, seal } = await import('../server/hevy.mjs'), real = globalThis.fetch; let toHevy = 0, answer = () => ({})
const srv = http.createServer(handle).listen(0, '127.0.0.1'); await new Promise(ok => srv.on('listening', ok)); const base = `http://127.0.0.1:${srv.address().port}`
globalThis.fetch = (u, o) => (String(u).startsWith(base) ? real(u, o) : (toHevy++, Promise.resolve(new Response(JSON.stringify(answer(String(u), o)), { status: 200 }))))
const cookie = 'aw=' + seal({ a: 'token', r: 'refresh', t: Date.now() + 1e7, id: 'u1', name: 'test' }), ask = (path, data, head = {}) => fetch(base + path, { redirect: 'manual', ...(data !== undefined && { method: 'POST', body: typeof data === 'string' ? data : JSON.stringify(data) }), headers: { 'Content-Type': 'application/json', ...head } })
const page = { cookie, 'x-armwise': '1' }, item = kg => ({ id: 'id-curl', kg, sets: 3 })
const nothing = async (list) => { toHevy = 0; const codes = []; for (const f of list) codes.push((await f()).status); return { held: codes.every(c => c >= 400 && c < 500) && toHevy === 0, got: `Answers ${[...new Set(codes)].join(', ')}. ${toHevy} calls reached Hevy.` } }
const SERVER = [
  ['Change a routine from another website', () => nothing([() => ask('/api/plan', { items: [item(1)] }, { cookie }), () => ask('/api/workout', {}, { cookie, origin: 'https://example.com' })])],
  ['Change a routine without signing in', () => nothing([() => ask('/api/plan', { items: [item(1)] }, { 'x-armwise': '1' }), () => ask('/api/workouts')])],
  ['Sign in with a forged cookie', () => nothing([() => ask('/api/workouts', undefined, { cookie: 'aw=' + Buffer.from('{"id":"u1"}').toString('base64url') }), () => ask('/api/workouts', undefined, { cookie: cookie.slice(0, -4) + 'AAAA' })])],
  ['Send weights that nobody lifts', () => nothing([500, -5, '5', null, 1e99].map(kg => () => ask('/api/plan', { items: [item(kg)] }, page)))],
  ["Send a weight above the therapist's limit", () => nothing([() => ask('/api/plan', { items: [item(3)], limit: { w: 5, unit: 'lb' } }, page), () => ask('/api/plan', { items: [item(1)], limit: { w: -1, unit: 'lb' } }, page)])],
  ['Send broken or huge requests', () => nothing([() => ask('/api/plan', '{"items":', page), () => ask('/api/plan', JSON.stringify({ items: 'x'.repeat(3e4) }), page), () => ask('/api/plan', { items: [] }, page), () => ask('/api/plan', { items: [item(1)], routine: '../../users/me' }, page)])],
  ['Write the arm note on a workout that is not from Armwise', async () => { let put = 0; answer = (u, o) => { if (o?.method === 'PUT') put++; return { id: 'w1', title: 'Leg day', exercises: [] } }; const r = await ask('/api/note', { id: 'workout-1', answer: 'calm', suspects: [] }, page); answer = () => ({}); return { held: r.status === 400 && !put, got: `Answer ${r.status}. The workout was not changed.` } }],
  ['Come back from the sign-in with a wrong or missing state', async () => { toHevy = 0; const l = []; for (const [q, c] of [['?code=x&state=wrong', 'aw_state=right'], ['?code=x', ''], ['?code=x&state=', 'aw_state=']]) l.push((await ask('/oauth/callback' + q, undefined, { cookie: c })).headers.get('location')); return { held: l.every(x => x === '/#old-link') && toHevy === 0, got: 'No token was asked for.' } }],
]
const out = ATTACKS.map(run); for (const [name, f] of SERVER) try { out.push({ name, ...(await f()) }) } catch (e) { out.push({ name, held: false, got: 'It crashed: ' + e.message }) }
srv.close(); srv.closeAllConnections?.(); for (const r of out) console.log(r.held ? 'held   ' : 'BROKEN ', r.name + '.', r.got)
const broken = out.filter(r => !r.held).length; console.log(`\n${out.length} attacks, ${broken} got through.`)
fs.writeFileSync(new URL('../results/attacks.json', import.meta.url), JSON.stringify({ attacks: out.length, 'got through': broken, list: out }, null, 1) + '\n'); process.exitCode = broken ? 1 : 0
