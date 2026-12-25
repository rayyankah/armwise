// The server against a pretend Hevy that behaves like the real one: it replaces whole routines, and each refresh token works once.
import test from 'node:test'; import assert from 'node:assert/strict'
Object.assign(process.env, { HEVY_CLIENT_ID: 'id', HEVY_CLIENT_SECRET: 'secret-for-tests', HEVY_REDIRECT_URI: 'http://localhost:3000/oauth/callback' })
const { handle, seal, open, merge } = await import('../server/hevy.mjs')
let H; const reset = () => { H = { routines: {}, sizes: {}, refresh: 'r1', n: 1, seen: [], down: false, limit: false, forget: false } }
globalThis.fetch = async (url, o = {}) => {
  const u = new URL(url), m = o.method || 'GET', J = (c, x) => new Response(JSON.stringify(x), { status: c }); H.seen.push(`${m} ${u.pathname}`)
  if (H.down) throw Error('no network')
  if (u.pathname === '/api/token') { const f = o.body; if (f.get('client_secret') !== 'secret-for-tests') return J(401, {}); if (f.get('grant_type') === 'refresh_token') { if (f.get('refresh_token') !== H.refresh) return J(400, { error: 'invalid_grant' }); H.refresh = 'r' + ++H.n } else if (f.get('code') !== 'good') return J(400, {}); return J(200, { access_token: 'a' + H.n, refresh_token: H.refresh, expires_in: 3600, user_id: 'u1', username: 'ruth' }) }
  if (!/^Bearer a\d/.test(o.headers.Authorization)) return J(401, {})
  const b = o.body && JSON.parse(o.body), r = u.pathname.match(/^\/v1\/routines\/(.+)/)
  if (u.pathname === '/v1/routines' && m === 'POST') { if (H.limit) return J(403, { error: 'routine-limit-exceeded' }); H.routines.abcdefgh1 = { id: 'abcdefgh1', ...b.routine }; return J(201, { routine: H.routines.abcdefgh1 }) }
  if (u.pathname === '/v1/routines') return J(200, { page_count: 1, routines: Object.values(H.routines) })
  if (r) { const x = H.routines[r[1]]; if (!x) return J(404, {}); if (m === 'PUT' && !H.forget) H.routines[r[1]] = { ...x, ...b.routine }; return J(200, { routine: H.routines[r[1]] }) }
  if (u.pathname === '/v1/workouts') { const p = +u.searchParams.get('page'); return J(200, { page_count: 5, workouts: Array.from({ length: 10 }, (_, i) => ({ id: `w${p}-${i}`, start_time: new Date(Date.UTC(2026, 5, 60 - (p - 1) * 10 - i)).toISOString(), title: 'x', exercises: [{ exercise_template_id: 'ROW1', title: 'Row', sets: [{ type: 'normal', weight_kg: 1, reps: 10 }] }] })) }) }
  if (u.pathname === '/v1/body_measurements' && m === 'POST') { if (H.sizes[b.date]) return J(409, {}); H.sizes[b.date] = b; return J(201, {}) }
  if (u.pathname === '/v1/body_measurements') return J(200, { page_count: 1, body_measurements: Object.values(H.sizes) })
  if (u.pathname.startsWith('/v1/body_measurements/')) { const d = u.pathname.split('/').pop(); if (m === 'PUT') H.sizes[d] = { date: d, ...b }; return J(200, H.sizes[d]) }
  return J(404, {})
}
async function ask(method, url, { body, jar = 'aw=' + seal({ a: 'a1', r: 'r1', t: Date.now() + 1e6, id: 'u1', name: 'ruth' }), head = { 'x-armwise': '1' } } = {}) {
  const res = { h: {}, setHeader(k, v) { this.h[k.toLowerCase()] = v }, writeHead(c, h) { this.code = c; for (const k in h) this.h[k.toLowerCase()] = h[k] }, end(t) { this.text = t || '' } }
  await handle({ method, url, headers: { host: 'localhost:3000', cookie: jar, ...head }, ...(method === 'POST' ? { body } : {}) }, res); let j = null; try { j = JSON.parse(res.text) } catch {} return { code: res.code, j, h: res.h }
}
const row = (kg, o = {}) => ({ id: 'ROW1', kg, sets: 3, skip: false, ...o })
test('the cookie hides the tokens and cannot be changed', () => { const c = seal({ a: 'token' }); assert.ok(!c.includes('token')); assert.equal(open(c).a, 'token'); assert.equal(open(c.slice(0, -2) + 'xx'), null); assert.equal(open(''), null) })
test('sign-in needs the same state that was sent out', async () => {
  reset(); const a = await ask('GET', '/api/login', { jar: '' }), state = a.h['set-cookie'][0].match(/aw_state=([^;]+)/)[1]; assert.match(a.h.location, /^https:\/\/hevy\.com\/oauth\/authorize\?/)
  assert.equal((await ask('GET', '/oauth/callback?code=good&state=wrong', { jar: 'aw_state=' + state })).h.location, '/#old-link'); assert.equal((await ask('GET', '/oauth/callback?code=good&state=', { jar: '' })).h.location, '/#old-link')
  assert.equal((await ask('GET', `/oauth/callback?error=access_denied&state=${state}`, { jar: 'aw_state=' + state })).h.location, '/#declined')
  const ok = await ask('GET', `/oauth/callback?code=good&state=${state}`, { jar: 'aw_state=' + state }); assert.equal(ok.h.location, '/#connected'); assert.match(ok.h['set-cookie'][1], /HttpOnly; SameSite=Lax/) })
test('another website cannot change a routine', async () => { reset(); assert.equal((await ask('POST', '/api/plan', { body: { items: [row(1)] }, head: {} })).code, 403); assert.equal(H.seen.length, 0) })
test('without a cookie nothing is read', async () => { reset(); assert.equal((await ask('GET', '/api/workouts', { jar: '' })).code, 401); assert.equal((await ask('GET', '/api/me', { jar: 'aw=junk' })).j.connected, false) })
test('makes a routine, then changes only its own weights', async () => {
  reset(); const a = await ask('POST', '/api/plan', { body: { items: [row(.4536)] } }); assert.equal(a.code, 200); const R = H.routines.abcdefgh1
  R.title = 'My own title'; R.exercises[0].pinned_notes = [{ content: 'slowly' }]; R.exercises[0].rest_seconds = 45; R.exercises[0].sets.unshift({ type: 'warmup', weight_kg: 0, reps: 5 }); R.exercises.push({ exercise_template_id: 'SQUAT', superset_id: null, rest_seconds: 120, pinned_notes: [], sets: [{ type: 'normal', weight_kg: 40, reps: 8 }] })
  const b = await ask('POST', '/api/plan', { body: { routine: a.j.routine, items: [row(.6804)] } }), N = H.routines.abcdefgh1; assert.equal(b.code, 200)
  assert.equal(N.title, 'My own title'); assert.equal(N.exercises[0].pinned_notes[0].content, 'slowly'); assert.equal(N.exercises[0].rest_seconds, 45); assert.equal(N.exercises[0].sets[0].type, 'warmup'); assert.deepEqual(N.exercises[0].sets.slice(1).map(s => s.weight_kg), [.6804, .6804, .6804]); assert.equal(N.exercises[1].sets[0].weight_kg, 40) })
test('a skipped exercise says so, and the note goes away again', () => { const r = { exercises: [{ exercise_template_id: 'ROW1', sets: [], pinned_notes: [{ content: 'mine' }] }] }, a = merge(r, [row(1, { skip: true })]); assert.equal(a.exercises[0].pinned_notes.length, 2); assert.equal(a.exercises[0].sets[0].weight_kg, 0); assert.deepEqual(merge(a, [row(1)]).exercises[0].pinned_notes, [{ content: 'mine' }]) })
test('an exercise that was removed in Hevy is reported', () => assert.deepEqual(merge({ exercises: [] }, [row(1)]).missing, ['ROW1']))
test('says so when Hevy did not keep the weights', async () => { reset(); const a = await ask('POST', '/api/plan', { body: { items: [row(1)] } }); H.forget = true; assert.equal((await ask('POST', '/api/plan', { body: { routine: a.j.routine, items: [row(2)] } })).j.code, 'not-saved') })
test('refuses impossible weights', async () => { reset(); for (const kg of [-1, 999, NaN, '5', null]) assert.equal((await ask('POST', '/api/plan', { body: { items: [row(kg)] } })).code, 400); assert.equal((await ask('POST', '/api/plan', { body: { items: [] } })).code, 400); assert.equal((await ask('POST', '/api/plan', { body: { routine: '../workouts', items: [row(1)] } })).code, 400); assert.equal(H.seen.length, 0) })
test('full account, deleted routine, no network', async () => { reset(); H.limit = true; assert.equal((await ask('POST', '/api/plan', { body: { items: [row(1)] } })).j.code, 'routine-limit'); assert.equal((await ask('POST', '/api/plan', { body: { routine: 'gone-gone', items: [row(1)] } })).j.code, 'missing'); H.down = true; assert.equal((await ask('GET', '/api/routine')).j.code, 'hevy-down') })
test('a new refresh token is kept, also when the request fails afterwards', async () => {
  reset(); const old = 'aw=' + seal({ a: 'a0', r: 'r1', t: 0, id: 'u1', name: 'ruth' }); const a = await ask('POST', '/api/plan', { jar: old, body: { routine: 'gone-gone', items: [row(1)] } }); assert.equal(a.code, 404); assert.equal(open(a.h['set-cookie'][0].match(/aw=([^;]+)/)[1]).r, 'r2'); assert.equal((await ask('GET', '/api/routine', { jar: old })).j.code, 'signed-out') })
test('reads workouts back to a date, and not further', async () => { reset(); const a = await ask('GET', '/api/workouts?since=' + new Date(Date.UTC(2026, 5, 45)).toISOString()); assert.equal(a.j.workouts.length, 16); assert.equal(a.j.complete, true); assert.ok(!('title' in a.j.workouts[0].ex)) })
test('arm sizes need consent and keep what was measured that day', async () => { reset(); H.sizes['2026-12-26'] = { date: '2026-12-26', weight_kg: 70, waist: 80, picture_url: 'x' }; assert.equal((await ask('POST', '/api/arm', { body: { date: '2026-12-26', left_bicep_cm: 30 } })).code, 400); assert.equal((await ask('POST', '/api/arm', { body: { date: '2026-12-26', consent: true, left_bicep_cm: 30 } })).code, 200); assert.equal(H.sizes['2026-12-26'].waist, 80); assert.equal(H.sizes['2026-12-26'].left_bicep_cm, 30); assert.ok(!('picture_url' in H.sizes['2026-12-26'])) })
