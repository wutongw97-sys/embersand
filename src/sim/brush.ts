import { Material } from './material'
import type { World } from './world'

export interface Point { x: number; y: number }
export const SEED_SPACING = 10

/** Stamp a disk at most one grid cell apart along the dominant axis. */
export function stroke(world: World, from: Point, to: Point, size: number, kind: Material) {
  const dx = to.x - from.x, dy = to.y - from.y
  const steps = Math.max(Math.abs(dx), Math.abs(dy))
  // A click sows one seed, even at the largest brush size. Never replace the soil.
  if (kind === Material.Plant) {
    const count = Math.max(1, Math.floor(steps / SEED_SPACING))
    for (let s = 1; s <= count; s++) {
      const x = from.x + Math.round(dx * s / count)
      let y = from.y + Math.round(dy * s / count)
      const ground = world.get(x, y)
      if (ground === Material.Sand || ground === Material.Stone || ground === Material.Wood || ground === Material.Water) y--
      if (world.get(x, y) === Material.Empty) world.set(x, y, kind)
    }
    return
  }
  const offset = Math.floor(size / 2)
  const center = (size - 1) / 2
  for (let s = 0; s <= steps; s++) {
    const t = steps === 0 ? 0 : s / steps
    const x = from.x + Math.round(dx * t) - offset
    const y = from.y + Math.round(dy * t) - offset
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        if ((col - center) ** 2 + (row - center) ** 2 <= (size / 2) ** 2) {
          world.set(x + col, y + row, kind)
        }
      }
    }
  }
}
