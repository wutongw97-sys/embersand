import { expect, it } from 'vitest'
import { stroke } from './brush'
import { Material as M } from './material'
import { World } from './world'

it('draws an unbroken one-pixel diagonal in a single pointer move', () => {
  const world = new World()
  stroke(world, { x: 310, y: 8 }, { x: 10, y: 188 }, 1, M.Stone)
  expect(world.count).toBe(301)
  for (let n = 0; n <= 300; n++) {
    expect(world.get(310 - n, 8 + Math.round(n * 0.6))).toBe(M.Stone)
  }
})

it('clips a brush at the corners and erases a stationary stroke', () => {
  const world = new World()
  const corner = { x: 0, y: 0 }
  stroke(world, corner, corner, 3, M.Sand)
  expect(world.count).toBe(4)
  stroke(world, corner, corner, 3, M.Empty)
  expect(world.count).toBe(0)
})
