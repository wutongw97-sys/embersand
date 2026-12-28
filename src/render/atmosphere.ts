import { FLASH_LIFE, HEIGHT, WIDTH } from '../sim/material'
import type { Flash } from '../sim/world'

const W = WIDTH / 4, H = HEIGHT / 4
const MW = WIDTH / 2, MH = HEIGHT / 2

/** Two separable passes over an 80 × 50 light field, independent of display DPI. */
function blur(input: Float32Array, tmp: Float32Array, output: Float32Array, radius: number) {
  const span = 2 * radius + 1
  for (let y = 0; y < H; y++) {
    const row = y * W
    let sum = 0
    for (let x = -radius; x < W; x++) {
      if (x + radius < W) sum += input[row + x + radius]
      if (x > radius) sum -= input[row + x - radius - 1]
      if (x >= 0) tmp[row + x] = sum / span
    }
  }
  for (let x = 0; x < W; x++) {
    let sum = 0
    for (let y = -radius; y < H; y++) {
      if (y + radius < H) sum += tmp[(y + radius) * W + x]
      if (y > radius) sum -= tmp[(y - radius - 1) * W + x]
      if (y >= 0) output[y * W + x] = sum / span
    }
  }
}

export class Atmosphere {
  private readonly heat = new Float32Array(W * H)
  private readonly tmp = new Float32Array(W * H)
  private readonly near = new Float32Array(W * H)
  private readonly far = new Float32Array(W * H)
  private readonly light = new ImageData(W, H)
  private readonly fog = new ImageData(MW, MH)
  private readonly density = new Float32Array(MW * MH * 3)
  private hasGas = false
  private hasLight = false

  constructor(private readonly glow: CanvasRenderingContext2D, private readonly mist: CanvasRenderingContext2D) {}

  begin() {
    this.heat.fill(0)
    this.density.fill(0)
    this.hasGas = this.hasLight = false
  }

  emit(x: number, y: number, energy: number) {
    const i = (y >> 2) * W + (x >> 2)
    this.heat[i] = Math.min(2.4, this.heat[i] + energy)
    this.hasLight = true
  }

  // Soft overlapping puffs. Keep steam, wood smoke and oil soot independent
  // until compositing so the result does not depend on cell traversal order.
  puff(x: number, y: number, channel: number, strength: number) {
    const cx = x >> 1, cy = y >> 1
    this.hasGas = true
    for (let dy = -1; dy <= 1; dy++) {
      if (cy + dy < 0 || cy + dy >= MH) continue
      for (let dx = -1; dx <= 1; dx++) {
        if (cx + dx < 0 || cx + dx >= MW) continue
        const weight = (dx ? 1 : 2) * (dy ? 1 : 2) / 16
        this.density[((cy + dy) * MW + cx + dx) * 3 + channel] += strength * weight
      }
    }
  }

  private drawMist() {
    if (!this.hasGas) return this.mist.clearRect(0, 0, MW, MH)
    const pixels = this.fog.data
    for (let i = 0, p = 0; i < this.density.length; i += 3, p += 4) {
      const steam = this.density[i], smoke = this.density[i + 1], soot = this.density[i + 2]
      const total = steam + smoke + soot
      if (!total) {
        pixels[p + 3] = 0
        continue
      }
      const rim = 52 / (1 + total * 2)
      pixels[p] = (198 * steam + 115 * smoke + 8 * soot) / total + rim
      pixels[p + 1] = (222 * steam + 120 * smoke + 7 * soot) / total + rim
      pixels[p + 2] = (242 * steam + 138 * smoke + 13 * soot) / total + rim
      pixels[p + 3] = 255 * total / (total + 1.15)
    }
    this.mist.putImageData(this.fog, 0, 0)
  }

  draw(flashes: readonly Flash[], tick: number) {
    this.drawMist()
    if (this.hasLight) {
      blur(this.heat, this.tmp, this.near, 1)
      blur(this.near, this.tmp, this.far, 3)
      blur(this.far, this.tmp, this.far, 3)
      const pixels = this.light.data
      for (let i = 0; i < this.heat.length; i++) {
        const p = i * 4
        pixels[p] = 255
        pixels[p + 1] = 67 + this.near[i] * 22
        pixels[p + 2] = 10
        pixels[p + 3] = Math.min(206, this.near[i] * 66 + this.far[i] * 132)
      }
      this.glow.putImageData(this.light, 0, 0)
    } else this.glow.clearRect(0, 0, W, H)

    if (!flashes.length) return
    this.glow.save()
    this.glow.globalCompositeOperation = 'lighter'
    for (const flash of flashes) {
      const age = (tick - flash.tick) / FLASH_LIFE
      const x = (flash.x + 0.5) / 4, y = (flash.y + 0.5) / 4, r = 6 + age * 7
      const burst = this.glow.createRadialGradient(x, y, 0, x, y, r)
      burst.addColorStop(0, '#fffde3')
      burst.addColorStop(0.3, '#ffbb52db')
      burst.addColorStop(1, '#ff420000')
      this.glow.globalAlpha = (1 - age) ** 2
      this.glow.fillStyle = burst
      this.glow.fillRect(x - r, y - r, 2 * r, 2 * r)
    }
    this.glow.restore()
  }
}
