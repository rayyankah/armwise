import test from 'node:test'; import assert from 'node:assert/strict'
import { figure, pose } from '../public/figure.js'; import { EXERCISES } from '../public/rules.js'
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
