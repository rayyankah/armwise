import test from 'node:test'
import assert from 'node:assert/strict'
import { hold } from '../public/things.js'

test('every weight between two dumbbells comes with something to hold', () => {
  assert.equal(hold(1, 'lb'), ''); assert.equal(hold(5, 'lb'), ''); assert.equal(hold(0, 'lb'), ''); assert.equal(hold(1.5, 'kg'), '')
  assert.equal(hold(1.5, 'lb'), 'Hold a 1 lb dumbbell and wear a half-pound wrist weight.')
  assert.equal(hold(0.75, 'kg'), 'Hold a 0.5 kg dumbbell and wear a 250 g wrist weight.')
  assert.match(hold(0.5, 'lb'), /^Wear a half-pound wrist weight/); assert.match(hold(0.25, 'kg'), /^Wear a 250 g wrist weight/)
  for (let w = 0; w <= 20; w += 0.5) assert.equal(hold(w, 'lb') !== '', w % 1 !== 0)
  for (let w = 0; w <= 10; w += 0.25) assert.equal(hold(w, 'kg') !== '', w % 0.5 !== 0)
})
