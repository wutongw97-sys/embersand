import {
  FIRE_LIFE, FLASH_LIFE, HEIGHT, Material as M, PLANT_FUEL, SMOKE_LIFE, STEAM_LIFE, WIDTH, WOOD_FUEL, WET_COOLING,
} from './material'

export interface Activity { sand: number; fire: number; quench: number; explosions: number }
export interface Flash { x: number; y: number; tick: number }
export const PlantPart = { Seed: 1, Stem: 2, Trunk: 3, Leaf: 4, Tip: 5 } as const
interface Shoot {
  form: 'grass' | 'shrub' | 'palm'
  lean: number
  tip: number
  stage: number
  height: number
  watered: boolean
}

/** Row-major grid. Life tracks gas / fuel lifetime or acid contact time. */
export class World {
  readonly cells = new Uint8Array(WIDTH * HEIGHT)
  readonly life = new Uint16Array(WIDTH * HEIGHT)
  readonly soot = new Uint8Array(WIDTH * HEIGHT)
  readonly activity: Activity = { sand: 0, fire: 0, quench: 0, explosions: 0 }
  readonly flashes: Flash[] = []
  // Only the root owns a growth plan. All parts remain ordinary, combustible Plant cells.
  readonly plantPart = new Uint8Array(WIDTH * HEIGHT)
  private readonly growth: (Shoot | undefined)[] = new Array(WIDTH * HEIGHT)
  private readonly lift = new Int8Array(WIDTH * HEIGHT)
  private readonly wet = new Uint8Array(WIDTH * HEIGHT)
  private readonly updated = new Uint8Array(WIDTH * HEIGHT)
  private readonly rigidSeen = new Uint8Array(WIDTH * HEIGHT)
  private readonly random: () => number
  count = 0
  tick = 0

  constructor(random = Math.random) {
    this.random = random
  }

  clear() {
    this.cells.fill(0)
    this.life.fill(0)
    this.soot.fill(0)
    this.plantPart.fill(0)
    this.growth.fill(undefined)
    this.lift.fill(0)
    this.wet.fill(0)
    this.rigidSeen.fill(0)
    this.flashes.length = 0
    this.resetActivity()
    this.count = 0
    this.tick = 0
  }

  private resetActivity() {
    const a = this.activity
    a.sand = a.fire = a.quench = a.explosions = 0
  }

  get(x: number, y: number): M {
    if (x < 0 || x >= WIDTH || y < 0 || y >= HEIGHT) return M.Empty
    return this.cells[y * WIDTH + x] as M
  }

  set(x: number, y: number, material: M) {
    if (x < 0 || x >= WIDTH || y < 0 || y >= HEIGHT) return
    const i = y * WIDTH + x
    if (this.cells[i] !== material) this.write(i, material)
  }

  private duration(max: number) {
    return Math.ceil(max * (0.5 + this.random() * 0.5))
  }

  private write(i: number, material: M, sooty = false) {
    if (this.cells[i] === M.Empty) this.count++
    if (material === M.Empty) this.count--
    this.cells[i] = material
    this.soot[i] = sooty ? 1 : 0
    this.plantPart[i] = material === M.Plant ? PlantPart.Seed : 0
    this.growth[i] = undefined
    this.lift[i] = this.wet[i] = 0
    this.life[i] = material === M.Fire ? this.duration(FIRE_LIFE)
      : material === M.Smoke ? this.duration(SMOKE_LIFE)
      : material === M.Steam ? this.duration(STEAM_LIFE) : 0
    this.updated[i] = 1
  }

  private swap(i: number, j: number) {
    if (this.cells[i] === M.Sand) this.activity.sand++
    const displaced = this.cells[j]
    const life = this.life[j]
    const part = this.plantPart[j]
    const soot = this.soot[j], lift = this.lift[j], growth = this.growth[j], wet = this.wet[j]
    this.cells[j] = this.cells[i]
    this.life[j] = this.life[i]
    this.soot[j] = this.soot[i]
    this.lift[j] = this.lift[i]
    this.plantPart[j] = this.plantPart[i]
    this.growth[j] = this.growth[i]
    this.wet[j] = this.wet[i]
    this.cells[i] = displaced
    this.life[i] = life
    this.soot[i] = soot
    this.lift[i] = lift
    this.plantPart[i] = part
    this.growth[i] = growth
    this.wet[i] = wet
    // A displaced particle also needs to skip the rest of this tick.
    this.updated[i] = this.updated[j] = 1
  }

  step() {
    for (let i = 0; i < this.wet.length; i++) if (this.wet[i]) this.wet[i]--
    this.updated.fill(0)
    this.resetActivity()
    const direction = this.tick++ % 2 === 0 ? 1 : -1
    const start = direction === 1 ? 0 : WIDTH - 1
    while (this.flashes.length && this.tick - this.flashes[0].tick >= FLASH_LIFE) this.flashes.shift()

    // Water gets the first pass so fire/lava cannot ignite fuel before quenching.
    this.quenchWaterContacts()

    // Resolve contacts before either participant can flow/fly out of reach.
    for (let i = 0; i < this.cells.length; i++) {
      const kind = this.cells[i]
      if (this.updated[i]) continue
      if (kind === M.Fire || kind === M.Lava || kind === M.TNT ||
        ((kind === M.Wood || kind === M.Plant) && this.life[i])) {
        this.react(i, kind)
      } else if (kind === M.Plant) {
        const shoot = this.growth[i]
        if (shoot) this.grow(i, shoot)
        // Catch the surface before the water can flow away in the gravity pass.
        else if (this.plantPart[i] === PlantPart.Seed && this.cells[i + WIDTH] === M.Water) this.sprout(i)
      } else if (kind === M.Acid) this.corrode(i)
    }

    this.moveRigidComponents()

    // Gravity is always bottom-up; reverse horizontal priority each tick.
    for (let y = HEIGHT - 1; y >= 0; y--) {
      for (let x = start; x >= 0 && x < WIDTH; x += direction) {
        const i = y * WIDTH + x
        const kind = this.cells[i]
        if (!kind || this.updated[i]) continue
        if (this.lift[i]) this.fly(i, x)
        else if (kind === M.Stone || kind === M.Glass || kind === M.TNT) continue
        else if (kind === M.Sand || kind === M.Water || kind === M.Oil || kind === M.Acid || kind === M.Lava) {
          if (kind !== M.Lava || this.random() < 0.22) this.fall(i, x, kind)
        } else if (kind === M.Wood || kind === M.Plant) {
          if (this.life[i]) this.burn(i, x)
          else if (this.plantPart[i] === PlantPart.Seed) {
            const below = this.cells[i + WIDTH]
            if (i + WIDTH >= this.cells.length || below === M.Sand || below === M.Stone ||
              below === M.Wood || below === M.Water || below === M.Glass) this.sprout(i)
            else this.fall(i, x, kind)
          }
        } else this.rise(i, x, kind)
      }
    }
  }

  private neighbor(i: number, a: M, b: M = a) {
    const c = this.cells
    const x = i % WIDTH
    if (c[i + WIDTH] === a || c[i + WIDTH] === b) return i + WIDTH
    if (c[i - WIDTH] === a || c[i - WIDTH] === b) return i - WIDTH
    if (x > 0 && (c[i - 1] === a || c[i - 1] === b)) return i - 1
    if (x < WIDTH - 1 && (c[i + 1] === a || c[i + 1] === b)) return i + 1
    return -1
  }

  private quenchWaterContacts() {
    const c = this.cells
    for (let i = 0; i < c.length; i++) {
      if (c[i] !== M.Water || this.updated[i]) continue
      const x = i % WIDTH
      const candidates = [i - WIDTH, i + WIDTH]
      if (x > 0) candidates.push(i - 1)
      if (x < WIDTH - 1) candidates.push(i + 1)
      for (const j of candidates) {
        if (j < 0 || j >= c.length) continue
        const kind = c[j]
        if (kind === M.Fire || kind === M.Lava ||
          ((kind === M.Wood || kind === M.Plant) && this.life[j])) {
          this.quench(j, kind, i)
          break
        }
      }
    }
  }

  private quench(i: number, kind: M, water: number) {
    this.write(water, M.Steam)
    if (kind === M.Lava) this.write(i, M.Stone)
    else if (kind === M.Fire) this.write(i, M.Empty)
    else {
      const part = this.plantPart[i]
      this.write(i, kind)
      this.plantPart[i] = part // A quenched leaf must not turn back into a seed.
      this.wet[i] = WET_COOLING
    }
    this.activity.quench++
  }

  private react(i: number, kind: M) {
    if (kind === M.TNT) {
      if (this.neighbor(i, M.Fire, M.Lava) !== -1) this.explode(i)
      return
    }
    const water = this.neighbor(i, M.Water)
    if (water !== -1) {
      this.quench(i, kind, water)
      return
    }
    if (kind !== M.Lava) this.activity.fire++
    if (kind !== M.Fire && kind !== M.Lava) return
    const charge = this.neighbor(i, M.TNT)
    if (charge !== -1) {
      this.explode(charge)
      return
    }
    const x = i % WIDTH
    this.heat(i - WIDTH, kind)
    this.heat(i + WIDTH, kind)
    if (x > 0) this.heat(i - 1, kind)
    if (x < WIDTH - 1) this.heat(i + 1, kind)
  }

  private heat(i: number, source: M) {
    const kind = this.cells[i]
    if (kind === M.Sand && source === M.Lava) this.write(i, M.Glass)
    else if (kind === M.Wood && !this.life[i] && !this.wet[i]) this.life[i] = this.duration(WOOD_FUEL)
    else if (kind === M.Plant && !this.life[i] && !this.wet[i]) {
      this.life[i] = this.duration(PLANT_FUEL)
      this.growth[i] = undefined
      this.updated[i] = 1
    } else if (kind === M.Oil) {
      // One-cell flame front per tick; a dense pool also vents soot at its surface.
      this.write(i, M.Fire)
      this.activity.fire += 3
      for (let vent = i - WIDTH; vent >= 0 && vent >= i - WIDTH * 6; vent -= WIDTH) {
        const above = this.cells[vent]
        if (above === M.Empty) {
          this.write(vent, M.Smoke, true)
          break
        }
        if (above !== M.Fire && above !== M.Oil && above !== M.Smoke) break
      }
    }
  }

  private corrode(i: number) {
    const surface = this.neighbor(i, M.Wood, M.Stone)
    if (surface === -1) {
      this.life[i] = 0
      return
    }
    // A drop clings to a reactive surface. Glass never enters this path.
    this.updated[i] = 1
    if (++this.life[i] < (this.cells[surface] === M.Wood ? 14 : 36)) return
    this.write(surface, M.Empty)
    this.life[i] = 0
    if (this.random() < 0.32) this.write(i, M.Empty)
  }

  private sprout(i: number) {
    const roll = this.random()
    const form = roll < 0.42 ? 'grass' : roll < 0.8 ? 'shrub' : 'palm'
    const shoot: Shoot = {
      form, lean: this.random() < 0.5 ? -1 : 1, tip: i, stage: 0, watered: false,
      height: (form === 'grass' ? 5 : form === 'shrub' ? 9 : 15) + Math.floor(this.random() * 4),
    }
    this.growth[i] = shoot
    this.plantPart[i] = PlantPart.Stem
    this.grow(i, shoot)
  }

  // Each successive pixel moves one column out and rises by the specified amount.
  // Stop at the first obstacle so a frond cannot jump a wall or wrap to another row.
  private frond(at: number, side: number, rises: number[], lush = false) {
    for (let n = 0; n < rises.length; n++) {
      const x = at % WIDTH + side
      at += side - rises[n] * WIDTH
      if (x < 0 || x >= WIDTH || this.cells[at] !== M.Empty) break
      this.write(at, M.Plant)
      this.plantPart[at] = n === rises.length - 1 ? PlantPart.Tip : PlantPart.Leaf
      if (lush && n % 2 === 1 && this.cells[at + WIDTH] === M.Empty) {
        this.write(at + WIDTH, M.Plant)
        this.plantPart[at + WIDTH] = PlantPart.Leaf
      }
    }
  }

  private grow(root: number, shoot: Shoot) {
    const { form, lean, tip } = shoot
    if (this.cells[tip] !== M.Plant || this.life[tip] || tip < WIDTH) {
      this.growth[root] = undefined
      return
    }
    // Even a mature dry plant can catch one passing drop, never drain a whole pool.
    if (!shoot.watered) {
      let water = this.neighbor(root, M.Water)
      if (water < 0) water = this.neighbor(tip, M.Water)
      if (water >= 0) {
        this.write(water, M.Empty)
        shoot.watered = true
        shoot.height += form === 'grass' ? 3 : 5
      }
    }
    if (shoot.stage >= shoot.height || (shoot.stage && this.tick % (shoot.watered ? 2 : 5))) return

    const stage = ++shoot.stage
    const remaining = shoot.height - stage
    const bend = form === 'palm' && remaining > 3 && stage % 5 === 0 ? lean : 0
    const x = tip % WIDTH + bend
    const next = tip - WIDTH + bend
    if (x < 0 || x >= WIDTH || this.cells[next] !== M.Empty) {
      this.growth[root] = undefined
      return
    }
    this.plantPart[tip] = form === 'palm' ? PlantPart.Trunk : PlantPart.Stem
    this.write(next, M.Plant)
    this.plantPart[next] = PlantPart.Tip
    shoot.tip = next
    if (stage === 1 && shoot.watered) {
      this.frond(next, -1, [0])
      this.frond(next, 1, [0])
    }

    if (form === 'grass') {
      if (stage === 2 || remaining === 1) {
        this.frond(next, lean, [1, 1, 0])
        this.frond(next, -lean, [1, 0])
      } else if (shoot.watered && stage === 4) this.frond(next, -lean, [1, 1, 1, 0])
    } else if (form === 'shrub') {
      if (stage % 2 === 0 || !remaining) {
        const side = stage % 4 === 0 ? lean : -lean
        this.frond(next, side, remaining > 2 ? [1, 0, 1, 0, 1] : [1, 1, 0], true)
        if (shoot.watered || remaining < 3) this.frond(next, -side, [1, 0, 1, 0], true)
      }
    } else if (remaining <= 2) {
      // A curved trunk opens into three tiers: drooping lower fans and a raised crown.
      const arc = remaining === 2 ? [0, 0, -1, -1, -1]
        : remaining === 1 ? [1, 0, 0, 0, -1, -1, -1] : [1, 1, 0, 0]
      this.frond(next, lean, arc, shoot.watered)
      this.frond(next, -lean, arc.slice(0, -1), shoot.watered)
    }
    if (!remaining && shoot.watered) this.growth[root] = undefined
  }

  private burn(i: number, x: number) {
    if (this.cells[i] === M.Plant && this.tick % 2 === 0) {
      // Include diagonal leaves. New embers wait until the following tick.
      for (let dy = -WIDTH; dy <= WIDTH; dy += WIDTH) {
        for (let dx = -1; dx <= 1; dx++) {
          const j = i + dy + dx
          if (x + dx >= 0 && x + dx < WIDTH && this.cells[j] === M.Plant) this.heat(j, M.Fire)
        }
      }
    }
    // Only exposed fuel vents flames. When spent, the ember itself breaks free.
    if (--this.life[i] === 0) {
      this.write(i, M.Fire)
      return
    }
    if (this.random() > 0.55) return
    let vent = i - WIDTH
    if (this.cells[vent] !== M.Empty) {
      const dx = this.random() < 0.5 ? -1 : 1
      if (x + dx < 0 || x + dx >= WIDTH) return
      vent = i + dx
    }
    if (this.cells[vent] === M.Empty) {
      this.write(vent, this.random() < 0.08 ? M.Smoke : M.Fire)
    }
  }

  private explode(i: number) {
    const chain = new Set<number>()
    this.explodeChain(i, chain)
  }

  private explodeChain(i: number, chain: Set<number>) {
    if (chain.has(i)) return
    chain.add(i)
    if (this.cells[i] === M.TNT) this.write(i, M.Fire)
    const x = i % WIDTH, y = Math.floor(i / WIDTH)
    this.activity.explosions++
    if (this.flashes.length >= 32) this.flashes.shift()
    this.flashes.push({ x, y, tick: this.tick })
    for (let dy = -9; dy <= 9; dy++) {
      if (y + dy < 0 || y + dy >= HEIGHT) continue
      for (let dx = -9; dx <= 9; dx++) {
        const r2 = dx * dx + dy * dy
        if (r2 > 81 || x + dx < 0 || x + dx >= WIDTH) continue
        const j = i + dx + dy * WIDTH
        const kind = this.cells[j]
        if (kind === M.TNT) {
          this.write(j, M.Fire)
          this.explodeChain(j, chain)
        } else if (kind === M.Oil || kind === M.Wood || kind === M.Plant ||
          (r2 < 49 && (kind === M.Empty || kind === M.Fire || kind === M.Smoke || kind === M.Steam))) {
          const smoke = r2 > 9 && (r2 >= 36 || this.random() < 0.3)
          this.write(j, smoke ? M.Smoke : M.Fire, smoke && kind === M.Oil)
        } else if (kind === M.Sand || kind === M.Water || kind === M.Acid || kind === M.Lava ||
          (r2 <= 25 && (kind === M.Stone || kind === M.Glass))) {
          if (kind === M.Stone || kind === M.Glass) this.write(j, M.Sand)
          this.lift[j] = (dx < 0 ? -1 : 1) * (12 - Math.floor(Math.sqrt(r2)))
          this.updated[j] = 0
        }
      }
    }
  }

  private isRigid(kind: number) {
    return kind === M.Stone || kind === M.Wood || kind === M.Glass || kind === M.TNT
  }

  private isSupport(kind: number) {
    return kind !== M.Empty && kind !== M.Fire && kind !== M.Smoke && kind !== M.Steam
  }

  private canRigidPass(kind: number) {
    return kind === M.Empty || kind === M.Smoke || kind === M.Steam
  }

  private moveRigidComponents() {
    this.rigidSeen.fill(0)
    const c = this.cells
    for (let start = 0; start < c.length; start++) {
      if (this.rigidSeen[start] || !this.isRigid(c[start])) continue
      const parts: number[] = []
      const queue = [start]
      this.rigidSeen[start] = 1
      let supported = false
      let active = false
      for (let q = 0; q < queue.length; q++) {
        const i = queue[q]
        parts.push(i)
        if (this.updated[i] || this.life[i] || this.wet[i] || this.lift[i]) active = true
        const x = i % WIDTH
        const neighbors = [i - WIDTH, i + WIDTH]
        if (x > 0) neighbors.push(i - 1)
        if (x < WIDTH - 1) neighbors.push(i + 1)
        for (const j of neighbors) {
          if (j < 0 || j >= c.length) continue
          if (this.isRigid(c[j])) {
            if (!this.rigidSeen[j]) {
              this.rigidSeen[j] = 1
              queue.push(j)
            }
          } else if (this.isSupport(c[j]) && this.plantPart[j] !== PlantPart.Seed) {
            supported = true
          }
        }
      }
      if (active || supported) continue
      const part = new Set(parts)
      let canMove = true
      for (const i of parts) {
        const below = i + WIDTH
        if (below >= c.length) {
          canMove = false
          break
        }
        if (!part.has(below) && !this.canRigidPass(c[below])) {
          canMove = false
          break
        }
      }
      if (!canMove) continue
      for (const i of parts) this.rigidSeen[i + WIDTH] = 1
      parts.sort((a, b) => b - a)
      for (const i of parts) this.swap(i, i + WIDTH)
    }
  }

  private fly(i: number, x: number) {
    const dx = Math.sign(this.lift[i])
    this.lift[i] -= dx
    // Scatter outwards through the fireball, then hand back to normal gravity.
    const out = i + dx - WIDTH
    if (x + dx >= 0 && x + dx < WIDTH && this.canFly(out)) {
      this.swap(i, out)
    } else if (this.canFly(i - WIDTH)) this.swap(i, i - WIDTH)
    else this.lift[i] = 0
  }

  private canFly(target: number) {
    const other = this.cells[target]
    return other === M.Empty || other === M.Smoke || other === M.Steam || other === M.Fire
  }

  private canSink(target: number, kind: number) {
    const other = this.cells[target]
    return other === M.Empty || other === M.Smoke || other === M.Steam ||
      (other === M.Oil && (kind === M.Water || kind === M.Sand || kind === M.Acid)) ||
      (kind === M.Sand && (other === M.Water || other === M.Fire || other === M.Acid))
  }

  private fall(i: number, x: number, kind: number) {
    const below = i + WIDTH
    if (this.canSink(below, kind)) {
      this.swap(i, below)
      return
    }
    const first = this.random() < 0.5 ? -1 : 1
    for (let pass = 0; pass < 2; pass++) {
      const d = pass === 0 ? first : -first
      if (x + d >= 0 && x + d < WIDTH && this.canSink(below + d, kind)) {
        this.swap(i, below + d)
        return
      }
    }
    if (kind === M.Sand || kind === M.Plant) return

    // Viscosity limits horizontal travel; never jump a wall or pit.
    const reach = kind === M.Lava ? 1 : kind === M.Water ? 4 : 3
    for (let pass = 0; pass < 2; pass++) {
      const d = pass === 0 ? first : -first
      let end = i
      for (let n = 1; n <= reach; n++) {
        const dx = n * d
        if (x + dx < 0 || x + dx >= WIDTH || this.cells[i + dx] !== M.Empty) break
        end = i + dx
        if (this.canSink(end + WIDTH, kind)) break
      }
      if (end !== i) {
        this.swap(i, end)
        return
      }
    }
  }

  private rise(i: number, x: number, kind: number) {
    if (--this.life[i] === 0) {
      this.write(i, kind === M.Fire && this.random() < 0.12 ? M.Smoke : M.Empty)
      return
    }
    const flame = kind === M.Fire
    if (this.random() > (flame ? 0.66 : 0.45)) return
    const breeze = Math.sin((this.tick + Math.floor(i / WIDTH) * 3) * 0.054)
    const d = this.random() < (flame ? 0.5 : 0.5 + breeze * 0.31) ? -1 : 1
    const up = i - WIDTH
    const drift = this.random() < (flame ? 0.34 : 0.48)
    if (!drift && this.cells[up] === M.Empty) return this.swap(i, up)
    for (let pass = 0; pass < 2; pass++) {
      const dx = pass === 0 ? d : -d
      if (x + dx >= 0 && x + dx < WIDTH && this.cells[up + dx] === M.Empty) {
        return this.swap(i, up + dx)
      }
    }
    if (this.cells[up] === M.Empty) this.swap(i, up)
    else if (x + d >= 0 && x + d < WIDTH && this.cells[i + d] === M.Empty) this.swap(i, i + d)
  }
}
