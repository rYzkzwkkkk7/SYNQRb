import test from 'node:test'
import assert from 'node:assert/strict'
import { removeEdgeWhiteMatte } from './image-matte.js'

const image = (w, h, color) => {
  const data = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) data.set([...color, 255], i * 4)
  return data
}

test('removes white corner matte connected to the outer edge', () => {
  const data = image(5, 5, [20, 40, 80])
  data.set([255, 255, 255, 255], 0)
  data.set([248, 249, 250, 255], 4 * 4)
  const out = removeEdgeWhiteMatte(data, 5, 5)
  assert.equal(out[3], 0)
  assert.equal(out[4 * 4 + 3], 0)
  assert.equal(out[(2 * 5 + 2) * 4 + 3], 255)
})

test('preserves isolated white details inside the mascot', () => {
  const data = image(5, 5, [20, 40, 80])
  data.set([255, 255, 255, 255], (2 * 5 + 2) * 4)
  const out = removeEdgeWhiteMatte(data, 5, 5)
  assert.equal(out[(2 * 5 + 2) * 4 + 3], 255)
})

test('preserves transparent pixels and colored edge pixels', () => {
  const data = image(3, 3, [0, 180, 255])
  data[3] = 0
  const out = removeEdgeWhiteMatte(data, 3, 3)
  assert.equal(out[3], 0)
  assert.equal(out[(1 * 3 + 1) * 4 + 3], 255)
  assert.equal(out[(1 * 3 + 1) * 4 + 1], 180)
})
