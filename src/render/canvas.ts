import { HEIGHT, Material as M, WIDTH } from '../sim/material'
import { PlantPart, type World } from '../sim/world'
import { Atmosphere } from './atmosphere'

function context(canvas: HTMLCanvasElement, scale = 1) {
  canvas.width = WIDTH / scale
  canvas.height = HEIGHT / scale
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('此浏览器不支持 Canvas 2D')
  ctx.imageSmoothingEnabled = false
  return ctx
}

// The grain is fixed in space. A paused frame never shimmers or consumes RNG.
function hash(x: number, y: number) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return (h ^ (h >>> 16)) >>> 0
}

// Cluster neighboring stone pixels into small, irregular facets once on load.
function stoneShade(x: number, y: number) {
  const u = x / 10
  const v = y / 7
  let nearest = Infinity, second = Infinity, shade = 0
  for (let row = Math.floor(v) - 1; row <= Math.floor(v) + 1; row++) {
    for (let col = Math.floor(u) - 1; col <= Math.floor(u) + 1; col++) {
      const seed = hash(col, row)
      const dx = col + (seed & 255) / 255 - u
      const dy = row + ((seed >> 8) & 255) / 255 - v
      const distance = dx * dx + dy * dy
      if (distance < nearest) {
        second = nearest
        nearest = distance
        shade = (seed >>> 16) % 24 - 12 + Math.round(dy * 3) * 5
      } else second = Math.min(second, distance)
    }
  }
  return shade - (second - nearest < 0.06 ? 12 : 0)
}

export class PixelRenderer {
  private readonly ctx: CanvasRenderingContext2D
  private readonly air: Atmosphere
  private readonly image: ImageData
  private readonly grain = new Uint8Array(WIDTH * HEIGHT)
  private readonly stone = new Int8Array(WIDTH * HEIGHT)
  private readonly depth = new Uint8Array(WIDTH)

  constructor(canvas: HTMLCanvasElement, bloom: HTMLCanvasElement, mist: HTMLCanvasElement) {
    this.ctx = context(canvas)
    this.air = new Atmosphere(context(bloom, 4), context(mist, 2))
    this.image = this.ctx.createImageData(WIDTH, HEIGHT)
    for (let i = 0; i < this.grain.length; i++) {
      const x = i % WIDTH, y = Math.floor(i / WIDTH)
      this.grain[i] = hash(x, y)
      this.stone[i] = stoneShade(x, y)
    }
  }

  render({ cells, life, soot, plantPart, tick, flashes }: World) {
    const pixels = this.image.data
    this.air.begin()
    const ripple = Math.floor(tick / 6)
    for (let i = 0; i < cells.length; i++) {
      const kind = cells[i]
      const p = i * 4
      if (kind === M.Empty) {
        pixels[p + 3] = 0
        continue
      }
      const x = i % WIDTH, y = Math.floor(i / WIDTH)
      const depth = this.depth[x] = cells[i - WIDTH] === kind ? this.depth[x] + 1 : 0
      const noise = this.grain[i]
      let light = (noise - 128) * 0.09
      let color = 0, alpha = 255
      switch (kind) {
        case M.Sand: {
          color = depth === 0 ? 0xffe49b : depth < 4 ? 0xffce66
            : depth < 14 ? 0xffbc49 : depth < 27 ? 0xf9aa39 : 0xef912d
          if (noise < 20) light -= 16
          if (noise > 240) light += 22
          if (cells[i + WIDTH] === M.Stone) light -= 35
          break
        }
        case M.Water: {
          const wave = hash(Math.floor((x + ripple) / 6), y + Math.floor(tick / 36))
          color = depth === 0 ? (wave % 3 ? 0x63cbff : 0xb1edff)
            : depth < 3 ? 0x319eff : depth < 9 ? 0x237ffe : depth < 18 ? 0x1d68ec
            : depth < 28 ? 0x1755cb : 0x1544a8
          light *= 0.58
          if (depth > 0 && wave % 23 === 0) light += depth < 8 ? 33 : 12
          break
        }
        case M.Stone:
          color = depth === 0 ? 0x969cb0 : depth < 4 ? 0x72788e
            : depth < 10 ? 0x565d73 : depth < 18 ? 0x43495e : 0x353a51
          light = this.stone[i] + light * 0.66
          if (cells[i + WIDTH] === M.Empty) light -= 18
          break
        case M.Wood:
          color = life[i] ? (noise > 125 ? 0xf65a16 : 0xb52b0a)
            : depth === 0 ? 0xf1aa5f : depth % 4 === 3 ? 0x69351f : 0xb66131
          light += hash(x >> 3, y) % 33 - 16
          if (life[i]) this.air.emit(x, y, 0.06)
          break
        case M.Oil: {
          const film = hash((x + ripple) >> 3, y) % 5
          color = depth === 0 ? (film < 2 ? 0xf1b470 : 0xbc88d4)
            : depth < 3 ? 0x895575 : depth < 6 ? 0x513756 : 0x302334
          light *= 0.65
          break
        }
        case M.Lava: {
          const vein = Math.sin(x * 0.31 + y * 0.75 + tick * 0.035) + Math.sin(x * 0.17 - y * 0.54 - tick * 0.046)
          const hot = vein + noise / 270
          color = depth === 0 ? 0xffec92 : depth < 3 || hot > 2 ? 0xffb627
            : hot > 0.8 ? 0xff6a0c : hot > -0.5 ? 0xec3909 : 0xb7200c
          this.air.emit(x, y, depth < 2 ? 0.21 : 0.082 + hot * 0.014)
          break
        }
        case M.Acid:
          color = depth === 0 ? 0xedff8f : depth < 4 ? 0xb2f530 : depth < 9 ? 0x80cb24 : 0x48a32f
          if (life[i] || hash(x, y + ripple) % 29 === 0) color = 0xf4ffb8
          break
        case M.Glass: {
          const edge = !depth || cells[i + WIDTH] !== kind || x === 0 || x === WIDTH - 1 ||
            cells[i - 1] !== kind || cells[i + 1] !== kind
          const streak = (2 * x + y) % 27
          color = edge ? 0xadf6ff : streak < 3 || streak === 6 ? 0x97e9fb : 0x4a9eb9
          alpha = edge ? 230 : streak < 7 ? 155 : 108
          light *= 0.5
          break
        }
        case M.Plant: {
          const part = plantPart[i]
          if (life[i]) {
            color = noise > 90 ? 0xff9c13 : 0xf0490c
            this.air.emit(x, y, 0.11)
          } else if (part === PlantPart.Seed) color = 0xffdf84
          else if (part === PlantPart.Trunk) color = y % 4 === 0 ? 0x956337 : 0xc38e4d
          else if (part === PlantPart.Stem) color = depth < 3 ? 0x80bf4b : 0x468748
          else {
            color = part === PlantPart.Tip ? 0xc4ef72 : depth ? 0x32945b : 0x6cd659
            light += Math.sin(tick * 0.045 + x * 0.32 + y * 0.14) * 7
          }
          break
        }
        case M.TNT:
          color = depth === 0 ? 0xff9f72 : depth % 9 === 4 || depth % 9 === 5 ? 0xffdfad
            : x % 4 === 0 ? 0x991d30 : 0xef3841
          break
        case M.Fire: {
          const fuel = life[i] + (noise % 6)
          color = fuel > 26 ? 0xfff39b : fuel > 18 ? 0xffc329 : fuel > 9 ? 0xff7415 : 0xff3c0d
          alpha = Math.min(255, life[i] * 45)
          this.air.emit(x, y, 0.18 + fuel * 0.009)
          break
        }
        case M.Smoke:
          color = soot[i] ? 0x100f18 : 0x9196a8
          alpha = Math.min(30, life[i] * 0.6)
          this.air.puff(x, y, soot[i] ? 2 : 1, Math.min(1, life[i] / 60) * (soot[i] ? 1.8 : 0.85))
          break
        case M.Steam:
          color = 0xd5efff
          alpha = Math.min(40, life[i])
          this.air.puff(x, y, 0, Math.min(1.35, life[i] / 38))
          break
      }
      pixels[p] = (color >> 16) + light
      pixels[p + 1] = ((color >> 8) & 255) + light
      pixels[p + 2] = (color & 255) + light
      pixels[p + 3] = alpha
    }
    this.ctx.putImageData(this.image, 0, 0)
    this.air.draw(flashes, tick)
  }
}
