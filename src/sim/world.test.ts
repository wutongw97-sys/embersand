import { describe, expect, it } from 'vitest'
import { stroke } from './brush'
import { HEIGHT, Material as M, SMOKE_LIFE, STEAM_LIFE, WIDTH, WOOD_FUEL } from './material'
import { PlantPart, World } from './world'

const bottom = HEIGHT - 1

function advance(world: World, steps: number) {
  for (let t = 0; t < steps; t++) world.step()
}

describe('gravity and density', () => {
  it('drops sand one row per step and stops at the floor', () => {
    const world = new World()
    world.set(12, bottom - 2, M.Sand)
    world.step()
    expect(world.get(12, bottom - 2)).toBe(M.Empty)
    expect(world.get(12, bottom - 1)).toBe(M.Sand)
    advance(world, 3)
    expect(world.get(12, bottom)).toBe(M.Sand)
    expect(world.count).toBe(1)
  })

  it('slides down the open diagonal when supported', () => {
    const world = new World()
    world.set(0, 2, M.Sand)
    world.set(0, 3, M.Stone)
    world.step()
    expect(world.get(1, 3)).toBe(M.Sand)
    expect(world.get(0, 3)).toBe(M.Stone)
  })

  it('sinks through a water column and displaces exactly one cell per tick', () => {
    const world = new World()
    for (let y = bottom - 4; y <= bottom; y++) {
      world.set(1, y, M.Water)
      world.set(0, y, M.Stone)
      world.set(2, y, M.Stone)
    }
    world.set(1, bottom - 4, M.Sand)
    for (let y = bottom - 3; y <= bottom; y++) {
      world.step()
      expect(world.get(1, y)).toBe(M.Sand)
      expect(world.get(1, y - 1)).toBe(M.Water)
    }
    expect(world.count).toBe(15)
    expect(world.cells.filter(c => c === M.Water)).toHaveLength(4)
  })

  it('spreads water laterally without crossing a wall or moving twice', () => {
    const world = new World(() => 0.8)
    world.set(0, bottom, M.Water)
    world.set(4, bottom, M.Stone)
    world.step()
    expect(world.get(3, bottom)).toBe(M.Water)
    expect(world.get(4, bottom)).toBe(M.Stone)
  })

  it('alternates which side takes a contested opening', () => {
    const world = new World()
    for (const winner of [1, 3]) {
      for (let x = 0; x <= 4; x++) world.set(x, bottom, x === 2 ? M.Empty : M.Stone)
      world.set(1, bottom - 1, M.Sand)
      world.set(3, bottom - 1, M.Sand)
      world.step()
      expect(world.get(winner, bottom - 1)).toBe(M.Empty)
      expect(world.get(2, bottom)).toBe(M.Sand)
    }
  })
})

describe('seed brush and rooted growth', () => {
  it.each([M.Sand, M.Stone, M.Wood])('drops one seed and branches on dry substrate %i', ground => {
    const world = new World(() => 0.5)
    world.set(20, bottom, ground)
    const point = { x: 20, y: bottom - 4 }
    stroke(world, point, point, 15, M.Plant)
    advance(world, 2)
    expect(world.count).toBe(2)
    expect(world.get(20, bottom - 2)).toBe(M.Plant)
    advance(world, 60)
    expect(world.get(20, bottom)).toBe(ground)
    expect(world.plantPart).toContain(PlantPart.Stem)
    expect(world.plantPart).toContain(PlantPart.Leaf)
    expect(world.plantPart).toContain(PlantPart.Tip)
  })

  it('does not anchor falling stone to an airborne seed', () => {
    const world = new World()
    world.set(10, 8, M.Plant)
    world.set(10, 9, M.Stone)
    advance(world, 3)
    expect(world.get(10, 11)).toBe(M.Plant)
    expect(world.get(10, 12)).toBe(M.Stone)
    expect(world.count).toBe(2)
  })

  it('accelerates a watered palm, then stops its crown at a finite size', () => {
    const dry = new World(() => 0.9), lush = new World(() => 0.9)
    for (const world of [dry, lush]) {
      world.set(22, bottom, M.Plant)
      world.step()
    }
    lush.set(23, bottom, M.Water)
    advance(dry, 50)
    advance(lush, 50)
    expect(lush.plantPart).toContain(PlantPart.Trunk)
    expect(lush.cells).not.toContain(M.Water)
    expect(lush.count).toBeGreaterThan(dry.count)
    const size = lush.count
    advance(lush, 12)
    expect(lush.count).toBe(size)
    lush.clear()
    expect(lush.plantPart.some(Boolean)).toBe(false)
  })

  it('preserves the cooled stem instead of reseeding or immediately reigniting it', () => {
    const world = new World(() => 0.5)
    world.set(14, bottom, M.Plant)
    world.step()
    const root = bottom * WIDTH + 14
    world.set(13, bottom, M.Fire)
    world.step()
    expect(world.life[root]).toBeGreaterThan(0)
    world.set(15, bottom, M.Water)
    world.step()
    world.set(13, bottom, M.Fire)
    world.step()
    expect(world.life[root]).toBe(0)
    expect(world.plantPart[root]).toBe(PlantPart.Stem)
  })
})

describe('heat and gases', () => {
  it.each([[0, 1], [0, -1], [1, 0], [-1, 0]])('quenches fire before water can move (%i, %i)', (dx, dy) => {
    const world = new World()
    world.set(10, 10, M.Fire)
    world.set(10 + dx, 10 + dy, M.Water)
    world.step()
    expect(world.get(10, 10)).toBe(M.Empty)
    expect(world.get(10 + dx, 10 + dy)).toBe(M.Steam)
    expect(world.count).toBe(1)
  })

  it('does not mistake opposite edges for neighbors', () => {
    const world = new World()
    world.set(WIDTH - 1, 0, M.Fire)
    world.set(0, 1, M.Water)
    world.step()
    expect(world.cells).not.toContain(M.Steam)
  })

  it('ignites wood, emits smoke and consumes the fuel', () => {
    const world = new World(() => 0)
    world.set(7, 50, M.Wood)
    world.set(8, 50, M.Fire)
    world.step()
    expect(world.life[50 * WIDTH + 7]).toBeGreaterThan(0)
    expect(world.get(7, 49)).toBe(M.Smoke)
    advance(world, WOOD_FUEL / 2 - 1)
    expect(world.get(7, 50)).toBe(M.Fire)
    expect(world.cells).not.toContain(M.Wood)
  })

  it('drops unsupported rigid blocks as one connected body but keeps supported bodies still', () => {
    const world = new World()
    world.set(20, 10, M.Stone)
    world.set(21, 10, M.Wood)
    world.set(20, 30, M.Stone)
    world.set(20, 31, M.Glass)
    world.set(20, 32, M.Sand)
    world.step()
    expect(world.get(20, 11)).toBe(M.Stone)
    expect(world.get(21, 11)).toBe(M.Wood)
    expect(world.get(20, 30)).toBe(M.Stone)
    expect(world.get(20, 31)).toBe(M.Glass)
  })

  it('quenches burning wood with water and blocks immediate re-ignition', () => {
    const world = new World(() => 0)
    world.set(10, 20, M.Wood)
    world.set(9, 20, M.Fire)
    world.step()
    world.set(10, 21, M.Water)
    world.step()
    expect(world.get(10, 21)).toBe(M.Steam)
    expect(world.life[20 * WIDTH + 10]).toBe(0)
    world.set(9, 20, M.Fire)
    world.step()
    expect(world.life[20 * WIDTH + 10]).toBe(0)
  })

  it('lets TNT fall and detonates adjacent TNT in the same blast chain', () => {
    const world = new World(() => 0.5)
    world.set(40, 10, M.TNT)
    world.step()
    expect(world.get(40, 11)).toBe(M.TNT)
    world.set(40, 12, M.Fire)
    world.set(41, 11, M.TNT)
    world.step()
    expect(world.activity.explosions).toBeGreaterThanOrEqual(2)
    expect(world.get(40, 11)).toBe(M.Fire)
  })

  it.each([M.Fire, M.Smoke, M.Steam])('rises once per tick and eventually dissipates (%i)', kind => {
    const world = new World(() => 0.3)
    world.set(50, 50, kind)
    world.step()
    expect(world.cells.indexOf(kind)).toBeGreaterThanOrEqual(49 * WIDTH)
    expect(world.cells.indexOf(kind)).toBeLessThan(50 * WIDTH)
    advance(world, Math.max(SMOKE_LIFE, STEAM_LIFE))
    expect(world.count).toBe(0)
  })

  it('clears lifetimes and counters and ignores brush pixels outside the grid', () => {
    const world = new World()
    world.set(-1, 5, M.Stone)
    world.set(40, 20, M.Fire)
    world.step()
    expect(world.count).toBe(1)
    world.clear()
    expect(world.tick).toBe(0)
    expect(world.count).toBe(0)
    expect(world.cells.some(Boolean)).toBe(false)
    expect(world.life.some(Boolean)).toBe(false)
  })
})
