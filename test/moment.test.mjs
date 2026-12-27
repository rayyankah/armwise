import test from 'node:test'; import assert from 'node:assert/strict'
import { way } from '../public/moment.js'; import { ruth } from '../public/sample.js'
const at = (w, d) => ({ at: `2026-10-${d}`, plan: { curl: w, row: w === null ? null : w - .5 } })
test('the way to a thing starts at the first weight and ends where it was reached', () => {
  const { s } = ruth(Date.now()), l = way(s.log, 5)
  assert.equal(l[0].w, 1); assert.equal(l.at(-1).w, 5); assert.equal(l.filter(x => x.w >= 5).length, 1)
  assert.deepEqual(way(s.log, 3).map(x => x.w), [1, 1.5, 2, 2.5, 3])
})
test('a lighter week stays in it, an unchanged week and a left out exercise do not break it', () => {
  assert.deepEqual(way([at(1, '01'), at(1, '02'), at(1.5, '03'), at(1, '04'), at(null, '05'), at(2, '06')], 2).map(x => x.w), [1, 1.5, 1, 0, 2])
  assert.equal(way([at(4, '01')], 1).length, 1)
})
