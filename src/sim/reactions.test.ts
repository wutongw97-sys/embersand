import { describe, expect, it } from 'vitest'
import { HEIGHT, Material as M, WIDTH } from './material'
import { loadScene } from './scene'
import { World } from './world'

describe('presets', () => {
  it('replaces the grid and resets time when switching scenes', () => {
    const world = new World(() => 0.5)
    loadScene(world)
    expect(world.cells).toContain(M.Fire)
    world.step()
    loadScene(world, 'lava')
    expect(world.tick).toBe(0)
    expect(world.cells).toContain(M.Lava)
    expect(world.cells).toContain(M.TNT)
    world.step()
    loadScene(world, 'rain')
    expect(world.cells).not.toContain(M.Lava)
    expect(world.cells).toContain(M.Glass)
    expect(world.cells).toContain(M.Acid)
    expect(world.count).toBe(world.cells.filter(Boolean).length)
  })
})

describe('lava contacts', () => {
  it.each([[0, -1], [0, 1], [-1, 0], [1, 0]])('makes stone and steam before motion (%i, %i)', (dx, dy) => {
    const world = new World(() => 0)
    world.set(15, 20, M.Lava)
    world.set(15 + dx, 20 + dy, M.Water)
    world.step()
    expect(world.get(15, 20)).toBe(M.Stone)
    expect(world.get(15 + dx, 20 + dy)).toBe(M.Steam)
    expect(world.count).toBe(2)
    expect(world.activity.quench).toBe(1)
    world.step()
    expect(world.activity.quench).toBe(0)
  })

  it('vitrifies touching sand and leaves glass stationary', () => {
    const world = new World(() => 0)
    world.set(8, 21, M.Sand)
    world.set(8, 22, M.Lava)
    world.set(9, 22, M.Sand)
    world.step()
    world.step()
    expect(world.get(8, 22)).toBe(M.Glass)
    expect(world.get(9, 23)).toBe(M.Glass)
    expect(world.count).toBe(3)
  })

  it('does not conduct heat across a row boundary', () => {
    const world = new World()
    world.set(WIDTH - 1, 6, M.Lava)
    world.set(0, 7, M.Water)
    world.step()
    expect(world.cells).not.toContain(M.Steam)
  })
})

describe('acid resistance', () => {
  it('keeps acid in continuous contact with glass without etching through it', () => {
    const world = new World(() => 0)
    const y = HEIGHT - 2
    for (let x = 0; x <= 2; x++) world.set(x, y + 1, M.Glass)
    world.set(0, y, M.Glass)
    world.set(2, y, M.Glass)
    world.set(1, y, M.Acid)
    for (let step = 0; step < 120; step++) world.step()
    expect(world.get(1, y)).toBe(M.Acid)
    expect(world.get(1, y + 1)).toBe(M.Glass)
    expect(world.cells.filter(c => c === M.Glass)).toHaveLength(5)
  })

  it.each([M.Wood, M.Stone])('etches material %i gradually', kind => {
    const world = new World(() => 0)
    world.set(4, 10, M.Acid)
    world.set(4, 11, kind)
    world.step()
    expect(world.get(4, 11)).toBe(kind)
    for (let step = 0; step < 40; step++) world.step()
    expect(world.cells).not.toContain(kind)
  })
})

describe('combustion and growth', () => {
  it('flashes through oil one cell per step and releases sooty smoke', () => {
    const world = new World(() => 0.5)
    const y = HEIGHT - 1
    world.set(0, y, M.Oil)
    world.set(1, y, M.Oil)
    world.set(2, y, M.Fire)
    world.step()
    expect(world.get(0, y)).toBe(M.Oil)
    expect(world.get(1, y)).toBe(M.Fire)
    expect(world.get(1, y - 1)).toBe(M.Smoke)
    expect(world.soot[(y - 1) * WIDTH + 1]).toBe(1)
    world.step()
    expect(world.get(0, y)).toBe(M.Fire)
  })

  it('spends water on branching shoots that can carry fire diagonally', () => {
    const world = new World(() => 0)
    world.set(12, 40, M.Plant)
    world.set(12, 41, M.Water)
    world.step()
    expect(world.get(12, 41)).toBe(M.Empty)
    expect(world.get(12, 39)).toBe(M.Plant)
    expect(world.get(11, 39)).toBe(M.Plant)
    world.set(13, 40, M.Fire)
    world.step()
    world.step()
    world.step()
    expect(world.life[39 * WIDTH + 11]).toBeGreaterThan(0)
  })

  it.each([M.Fire, M.Lava])('detonates TNT with %i and lifts nearby sand', source => {
    const world = new World(() => 0.5)
    world.set(30, 30, M.TNT)
    world.set(29, 30, source)
    world.set(33, 30, M.Sand)
    world.set(42, 30, M.Glass)
    world.step()
    expect(world.get(30, 30)).toBe(M.Fire)
    expect(world.cells).toContain(M.Smoke)
    expect(world.get(34, 29)).toBe(M.Sand)
    expect(world.get(42, 31)).toBe(M.Glass)
    expect(world.activity.explosions).toBe(1)
    expect(world.flashes).toHaveLength(1)
    expect(world.count).toBe(world.cells.filter(Boolean).length)
    world.clear()
    expect(world.flashes).toHaveLength(0)
    expect(world.activity.explosions).toBe(0)
  })
})
