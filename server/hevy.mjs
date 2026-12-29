// Talks to Hevy. There is no database: the tokens live in an encrypted cookie that the page's own scripts can't read.
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto'
const env = k => (process.env[k] || '').trim(), API = 'https://api.hevyapp.com', TOKEN = 'https://hevy.com/api/token'
class Fail extends Error { constructor(status, code, text) { super(text); this.status = status; this.code = code } }
const key = () => Buffer.from(hkdfSync('sha256', env('HEVY_CLIENT_SECRET'), 'armwise', 'session cookie', 32))
export function seal(o) { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key(), iv), d = Buffer.concat([c.update(JSON.stringify(o), 'utf8'), c.final()]); return Buffer.concat([iv, c.getAuthTag(), d]).toString('base64url') }
export function open(s) { try { const b = Buffer.from(s, 'base64url'), c = createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12)); c.setAuthTag(b.subarray(12, 28)); return JSON.parse(Buffer.concat([c.update(b.subarray(28)), c.final()]).toString('utf8')) } catch { return null } }
const cookies = req => Object.fromEntries((req.headers.cookie || '').split(/;\s*/).filter(Boolean).map(c => { const i = c.indexOf('='); return [c.slice(0, i), c.slice(i + 1)] }))
const secure = req => !/^(localhost|127\.0\.0\.1)(:|$)/.test(req.headers.host || '')
const cookie = (req, name, value, age) => `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secure(req) ? '; Secure' : ''}`
const HALF_YEAR = 180 * 86400

async function body(req) {
  if (req.body !== undefined) return typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
  let s = ''; for await (const c of req) { s += c; if (s.length > 2e4) throw new Fail(413, 'too-big', 'That is too much data.') }
  try { return JSON.parse(s || '{}') } catch { throw new Fail(400, 'bad-input', 'The page sent something unreadable.') }
}
async function send(url, o) { try { return await fetch(url, { ...o, signal: AbortSignal.timeout(15000) }) } catch { throw new Fail(503, 'hevy-down', 'Hevy did not answer. Please try again in a minute.') } }
async function token(form) {
  const r = await send(TOKEN, { method: 'POST', body: new URLSearchParams({ ...form, client_id: env('HEVY_CLIENT_ID'), client_secret: env('HEVY_CLIENT_SECRET') }) }), j = await r.json().catch(() => ({}))
  if (r.status >= 500 || r.status === 429) throw new Fail(503, 'hevy-down', 'Hevy did not answer. Please try again in a minute.')
  if (!r.ok || !j.access_token) throw new Fail(401, 'signed-out', 'Hevy asks you to connect again.')
  return { a: j.access_token, r: j.refresh_token, t: Date.now() + ((j.expires_in || 3600) - 120) * 1000, id: j.user_id, name: j.username }
}
async function call(ctx, method, path, data) {
  if (Date.now() > ctx.s.t) { const n = await token({ grant_type: 'refresh_token', refresh_token: ctx.s.r }); ctx.s = { ...ctx.s, a: n.a, r: n.r || ctx.s.r, t: n.t }; ctx.changed = true }
  const r = await send(API + path, { method, headers: { Authorization: 'Bearer ' + ctx.s.a, ...(data && { 'Content-Type': 'application/json' }) }, body: data && JSON.stringify(data) }), text = await r.text()
  let j = {}; try { j = JSON.parse(text) } catch {}
  if (r.ok) return j
  if (r.status === 401) throw new Fail(401, 'signed-out', 'Hevy asks you to connect again.')
  if (r.status === 429) throw new Fail(429, 'busy', 'Hevy is busy. Please try again in a few minutes.')
  if (r.status === 403 && /routine-limit/.test(text)) throw new Fail(403, 'routine-limit', 'Your free Hevy account already has 4 routines. Delete one in Hevy, then press the button again.')
  if (r.status === 403) throw new Fail(403, 'permission', 'Armwise has no permission for this yet. Please connect Hevy once more.')
  if (r.status === 404) throw new Fail(404, 'missing', 'Hevy could not find it.')
  if (r.status === 409) throw new Fail(409, 'exists', 'It already exists.')
  throw new Fail(r.status >= 500 ? 503 : 400, 'refused', 'Hevy refused this. Nothing was changed.')
}
const one = (j, k) => { const v = j[k] ?? j; return Array.isArray(v) ? v[0] : v }
const TITLE = 'Armwise', NOTES = 'Armwise sets these weights. Your other changes to this routine are kept.', SKIP = 'Skip this one for now.'
const num = (v, lo, hi) => { if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) throw new Fail(400, 'bad-input', 'One of the numbers is not possible.'); return v }
function items(list) {
  if (!Array.isArray(list) || !list.length || list.length > 12) throw new Fail(400, 'bad-input', 'The list of exercises is empty.')
  return list.map(i => { if (!/^[\w-]{4,40}$/.test(i.id || '')) throw new Fail(400, 'bad-input', 'An exercise is not known.'); return { id: i.id, add: i.add === true, gone: i.gone === true, kg: i.free === true || i.gone === true ? null : Math.round(num(i.kg, 0, 200) * 1e4) / 1e4, sets: Math.round(num(i.sets, 1, 5)), skip: !!i.skip } })
}
const blank = i => ({ exercise_template_id: i.id, superset_id: null, rest_seconds: 60, pinned_notes: i.skip ? [{ content: SKIP }] : [], sets: Array.from({ length: i.sets }, () => ({ type: 'normal', weight_kg: i.skip ? 0 : i.kg, reps: 10 })) })
// Hevy replaces the whole routine, so everything the person added is copied back unchanged.
export function merge(routine, list) {
  const left = new Map(list.map(i => [i.id, i])), missing = []
  const exercises = routine.exercises.filter(e => !left.get(e.exercise_template_id)?.gone).map(e => {
    const notes = (e.pinned_notes || []).map(n => ({ content: n.content })), i = left.get(e.exercise_template_id)
    const base = { exercise_template_id: e.exercise_template_id, superset_id: e.superset_id ?? null, rest_seconds: e.rest_seconds ?? null }
    if (!i) return { ...base, pinned_notes: notes, sets: e.sets.map(copy) }
    left.delete(i.id)
    const warm = e.sets.filter(s => s.type === 'warmup').map(copy)
    return { ...base, pinned_notes: [...notes.filter(n => n.content !== SKIP), ...(i.skip ? [{ content: SKIP }] : [])], sets: [...warm, ...blank(i).sets] }
  })
  // An exercise that is new in her plan is added. One that she took out of the routine herself stays out.
  for (const i of left.values()) if (i.gone) continue; else if (i.add) exercises.push(blank(i)); else missing.push(i.id)
  return { exercises, missing }
}
const copy = s => ({ type: s.type, weight_kg: s.weight_kg ?? null, reps: s.reps ?? null, distance_meters: s.distance_meters ?? null, duration_seconds: s.duration_seconds ?? null, custom_metric: s.custom_metric ?? null, ...(s.rep_range && { rep_range: s.rep_range }) })
const seen = r => r.exercises.map(e => ({ id: e.exercise_template_id, title: e.title, kg: e.sets.filter(s => s.type !== 'warmup').map(s => s.weight_kg ?? 0) }))
const NOTE = 'My arm the next day:', PLAIN = { row: 'row', press: 'chest press', raise: 'front raise', curl: 'curl', push: 'triceps extension' }
export function readNote(w) {
  if (w.title !== TITLE) return null; const m = String(w.description || '').match(/^My arm the next day: (same as usual|worse)(?: \(([^)]*)\))?\.$/m)
  return m && { answer: m[1] === 'worse' ? 'worse' : 'calm', suspects: (m[2] || '').split(', ').map(n => Object.keys(PLAIN).find(k => PLAIN[k] === n)).filter(Boolean) }
}
const PARTS = ['left_bicep_cm', 'right_bicep_cm', 'left_forearm_cm', 'right_forearm_cm']

const routes = {
  'GET /api/me': async ctx => ({ connected: true, name: ctx.s.name, id: ctx.s.id }),
  'GET /api/exercises': async ctx => {
    const all = []; for (let p = 1, n = 1; p <= n && p <= 40; p++) { const j = await call(ctx, 'GET', `/v1/exercise_templates?page=${p}&pageSize=100`); n = j.page_count || 1; all.push(...j.exercise_templates) }
    return { exercises: all.filter(t => t.type === 'weight_reps' || t.type === 'reps_only').map(t => ({ id: t.id, title: t.title, custom: !!t.is_custom })) }
  },
  'GET /api/workouts': async (ctx, u) => {
    const since = new Date(u.searchParams.get('since') || 0), out = []; if (isNaN(since)) throw new Fail(400, 'bad-input', 'The date is not possible.')
    let page = 1, pages = 1, more = true
    while (more && page <= pages && page <= 40) {
      const batch = await Promise.all([0, 1, 2].map(k => page + k).filter(p => p === 1 || p <= pages).slice(0, page === 1 ? 1 : 3).map(p => call(ctx, 'GET', `/v1/workouts?page=${p}&pageSize=10`)))
      for (const j of batch) { pages = j.page_count || 1; for (const w of j.workouts || []) { if (new Date(w.start_time) < since) more = false; else out.push(w) } }
      page += batch.length
    }
    return { complete: !more || page > pages, workouts: out.map(w => ({ id: w.id, start: w.start_time, title: w.title, note: readNote(w), titles: Object.fromEntries(w.exercises.map(e => [e.exercise_template_id, e.title])), ex: w.exercises.reduce((o, e) => { (o[e.exercise_template_id] ||= []).push(...e.sets.map(s => ({ type: s.type, kg: s.weight_kg, reps: s.reps }))); return o }, {}) })) }
  },
  // Finds the routine again on another phone or computer.
  'GET /api/routine': async ctx => {
    for (let p = 1, n = 1; p <= n && p <= 10; p++) { let j; try { j = await call(ctx, 'GET', `/v1/routines?page=${p}&pageSize=10`) } catch (e) { if (e.status === 404) break; throw e } n = j.page_count || 1; const r = (j.routines || []).find(r => r.title === TITLE); if (r) return { routine: r.id, now: seen(r) } }
    return { routine: null }
  },
  'POST /api/plan': async (ctx, u, b) => {
    const list = items(b.items)
    if (!b.routine) { const r = one(await call(ctx, 'POST', '/v1/routines', { routine: { title: TITLE, folder_id: null, notes: NOTES, exercises: list.filter(i => !i.gone).map(blank) } }), 'routine'), back = one(await call(ctx, 'GET', '/v1/routines/' + encodeURIComponent(r.id)), 'routine'); return { routine: r.id, now: seen(back), missing: [] } }
    if (!/^[\w-]{8,60}$/.test(b.routine)) throw new Fail(400, 'bad-input', 'The routine is not known.')
    const path = '/v1/routines/' + b.routine, old = one(await call(ctx, 'GET', path), 'routine'), m = merge(old, list)
    await call(ctx, 'PUT', path, { routine: { title: old.title, notes: NOTES, exercises: m.exercises } })
    const back = one(await call(ctx, 'GET', path), 'routine')
    const wrong = list.filter(i => !i.gone && !m.missing.includes(i.id) && !seen(back).some(e => e.id === i.id && e.kg.length && e.kg.every(k => Math.abs(k - (i.skip ? 0 : i.kg)) < 0.01)))
    if (wrong.length) throw new Fail(502, 'not-saved', 'Hevy did not keep the new weights. Please try again.')
    return { routine: b.routine, title: back.title, now: seen(back), missing: m.missing }
  },
  // Saves a workout that was done in Armwise. After a lost connection it first looks whether Hevy already has it.
  'POST /api/workout': async (ctx, u, b) => {
    const start = new Date(b.start), end = new Date(b.end), long = end - start
    if (isNaN(long) || long < 0 || long > 864e5) throw new Fail(400, 'bad-input', 'The time of the workout is not possible.')
    if (!Array.isArray(b.items) || !b.items.length || b.items.length > 12) throw new Fail(400, 'bad-input', 'The workout is empty.')
    const exercises = b.items.map(i => {
      if (!/^[\w-]{4,40}$/.test(i.id || '') || !Array.isArray(i.sets) || !i.sets.length || i.sets.length > 10) throw new Fail(400, 'bad-input', 'An exercise is not known.')
      return { exercise_template_id: i.id, superset_id: null, sets: i.sets.map(x => ({ type: 'normal', weight_kg: x.kg === null ? null : Math.round(num(x.kg, 0, 200) * 1e4) / 1e4, reps: Math.round(num(x.reps, 0, 100)) })) }
    })
    if (b.again) { const j = await call(ctx, 'GET', '/v1/workouts?page=1&pageSize=10'), had = (j.workouts || []).find(w => Math.abs(new Date(w.start_time) - start) < 1500); if (had) return { id: had.id } }
    const iso = d => d.toISOString().slice(0, 19) + 'Z'
    const w = one(await call(ctx, 'POST', '/v1/workouts', { workout: { title: TITLE, description: null, start_time: iso(start), end_time: iso(new Date(Math.max(+end, +start + 1000))), is_private: true, exercises } }), 'workout')
    return { id: w.id }
  },
  // Writes her answer into the description of a workout that Armwise saved. The rest of the workout is sent back as it was.
  'POST /api/note': async (ctx, u, b) => {
    if (!/^[\w-]{4,60}$/.test(b.id || '') || ![null, 'calm', 'worse'].includes(b.answer) || !Array.isArray(b.suspects) || b.suspects.some(k => !PLAIN[k])) throw new Fail(400, 'bad-input', 'The answer is not known.')
    const path = '/v1/workouts/' + b.id, w = one(await call(ctx, 'GET', path), 'workout'); if (w.title !== TITLE) throw new Fail(400, 'other', 'This is not an Armwise workout.')
    const rest = String(w.description || '').split('\n').filter(l => !l.startsWith(NOTE)), text = [...rest, ...(b.answer ? [`${NOTE} ${b.answer === 'calm' ? 'same as usual' : 'worse'}${b.answer === 'worse' && b.suspects.length ? ` (${b.suspects.map(k => PLAIN[k]).join(', ')})` : ''}.`] : [])].filter(Boolean).join('\n') || null
    await call(ctx, 'PUT', path, { workout: { title: w.title, description: text, start_time: w.start_time, end_time: w.end_time, is_private: true, exercises: w.exercises.map(e => ({ exercise_template_id: e.exercise_template_id, superset_id: e.superset_id ?? null, ...(e.pinned_notes?.length && { pinned_notes: e.pinned_notes.map(n => ({ content: n.content })) }), sets: e.sets.map(x => ({ ...copy(x), rep_range: undefined, rpe: x.rpe ?? null })) })) } })
    return { saved: true }
  },
  'GET /api/arm': async ctx => {
    const out = []; for (let p = 1, n = 1; p <= n && p <= 12; p++) { let j; try { j = await call(ctx, 'GET', `/v1/body_measurements?page=${p}&pageSize=10`) } catch (e) { if (e.status === 404) break; throw e } n = j.page_count || 1; out.push(...(j.body_measurements || [])) }
    return { sizes: out.filter(m => PARTS.some(k => m[k])).map(m => ({ date: m.date, ...Object.fromEntries(PARTS.map(k => [k, m[k] ?? null])) })) }
  },
  'POST /api/arm': async (ctx, u, b) => {
    if (b.consent !== true) throw new Fail(400, 'consent', 'Please agree first that the sizes may be saved in Hevy.')
    if (!/^\d{4}-\d\d-\d\d$/.test(b.date || '')) throw new Fail(400, 'bad-input', 'The date is not possible.')
    const v = {}; for (const k of PARTS) if (b[k] !== undefined && b[k] !== null) v[k] = num(b[k], 10, 90)
    if (!Object.keys(v).length) throw new Fail(400, 'bad-input', 'Please fill in at least one size.')
    try { await call(ctx, 'POST', '/v1/body_measurements', { date: b.date, ...v }) } catch (e) {
      if (e.code !== 'exists') throw e
      const old = one(await call(ctx, 'GET', '/v1/body_measurements/' + b.date), 'body_measurement'), { date, picture_url, ...rest } = old // keep what she measured on the same day
      await call(ctx, 'PUT', '/v1/body_measurements/' + b.date, { ...rest, ...v })
    }
    return { saved: true }
  },
}
export async function handle(req, res) {
  const u = new URL(req.url, 'http://x'), jar = cookies(req), headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' }, set = []
  const json = (c, o) => { if (set.length) res.setHeader('Set-Cookie', set); res.writeHead(c, { ...headers, 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(o)) }
  const go = l => { if (set.length) res.setHeader('Set-Cookie', set); res.writeHead(303, { ...headers, Location: l }); res.end() }
  try {
    if (u.pathname === '/api/login') {
      if (!env('HEVY_CLIENT_ID') || !env('HEVY_CLIENT_SECRET')) return go('/#setup-missing')
      const state = randomBytes(24).toString('base64url'); set.push(cookie(req, 'aw_state', state, 600))
      return go('https://hevy.com/oauth/authorize?' + new URLSearchParams({ client_id: env('HEVY_CLIENT_ID'), redirect_uri: env('HEVY_REDIRECT_URI'), state }))
    }
    if (u.pathname === '/oauth/callback') {
      set.push(cookie(req, 'aw_state', '', 0)); const a = Buffer.from(jar.aw_state || ''), b = Buffer.from(u.searchParams.get('state') || '')
      if (!a.length || a.length !== b.length || !timingSafeEqual(a, b)) return go('/#old-link')
      if (!u.searchParams.get('code')) return go('/#declined')
      const s = await token({ grant_type: 'authorization_code', code: u.searchParams.get('code') }).catch(() => null); if (!s) return go('/#not-connected')
      set.push(cookie(req, 'aw', seal(s), HALF_YEAR)); return go('/#connected')
    }
    if (u.pathname === '/api/logout' && req.method === 'POST') { set.push(cookie(req, 'aw', '', 0)); return json(200, { connected: false }) }
    const route = routes[`${req.method} ${u.pathname}`]; if (!route) return json(404, { code: 'unknown', error: 'There is nothing here.' })
    // A form on another website can't send this header, so it can't change anything in Hevy.
    if (req.method !== 'GET' && req.headers['x-armwise'] !== '1') return json(403, { code: 'forbidden', error: 'This request did not come from Armwise.' })
    const s = jar.aw && open(jar.aw); if (!s) return u.pathname === '/api/me' ? json(200, { connected: false }) : json(401, { code: 'signed-out', error: 'Please connect Hevy first.' })
    const ctx = { s, changed: false }; let out, err
    try { out = await route(ctx, u, req.method === 'GET' ? null : await body(req)) } catch (e) { err = e }
    if (ctx.changed) set.push(cookie(req, 'aw', seal(ctx.s), HALF_YEAR)) // also after an error, because each refresh token works once
    if (err) throw err
    json(200, out)
  } catch (e) {
    if (e.code === 'signed-out') set.push(cookie(req, 'aw', '', 0))
    if (!(e instanceof Fail)) console.error('error', e.name, e.message)
    json(e instanceof Fail ? e.status : 500, { code: e.code || 'error', error: e instanceof Fail ? e.message : 'Something went wrong here. Nothing was changed.' })
  }
}
