import test from 'node:test'; import assert from 'node:assert/strict'
import { figure, pose, BODY, STRETCHES, body, bodyPose } from '../public/figure.js'; import { EXERCISES, LEGS } from '../public/rules.js'
test('the weight stays inside the picture in every exercise', () => {
  for (const { key } of EXERCISES) {
    const [x, y, w, h] = figure(key).match(/viewBox="([^"]+)"/)[1].split(' ').map(Number)
    for (let k = 0; k <= 1.001; k += .05) {
      const seen = {}, part = q => ({ setAttribute: (n, v) => { seen[q + n] = v } }); pose({ querySelector: part }, key, k)
      for (const [n, v] of Object.entries(seen)) { if (!/c[xy]$/.test(n)) continue; const c = +v, side = n.endsWith('cx') ? [x, w] : [y, h]; assert.ok(c - 17 >= side[0] && c + 17 <= side[0] + side[1], `${key} at ${k.toFixed(2)}: ${n} ${v}`) }
      assert.ok(Object.keys(seen).some(n => n.endsWith('cy')))
    }
  }
})
test('legs, warm-up and stretches: every joint stays inside the picture, and no number breaks', () => {
  for (const { key } of LEGS) assert.ok(BODY[key].how); for (const t of STRETCHES) assert.ok(BODY[t.key])
  for (const key of Object.keys(BODY)) for (let k = 0; k <= 1.001; k += .05) for (const n of [0, 1]) {
    const [x, y, w, h] = body(key).match(/viewBox="([^"]+)"/)[1].split(' ').map(Number); bodyPose({ querySelector: () => ({ setAttribute: (a, v) => { for (const p of a === 'points' ? v.split(' ') : []) { const [c, d] = p.split(',').map(Number); assert.ok(c > x + 8 && c < x + w - 8 && d > y + 4 && d < y + h, `${key} ${k.toFixed(2)} ${p}`) } assert.ok(!String(v).includes('NaN')) } }) }, key, Math.min(1, k), n) } })
