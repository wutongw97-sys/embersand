import { HEIGHT, Material as M } from './material'
import { stroke } from './brush'
import type { World } from './world'

type Profile = [x: number, y: number][]

function heightAt(points: Profile, x: number) {
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1]
    const [x1, y1] = points[i]
    if (x >= x0 && x <= x1) return Math.round(y0 + (y1 - y0) * (x - x0) / (x1 - x0))
  }
  return Infinity
}

function box(world: World, kind: M, x: number, y: number, w: number, h: number) {
  for (let dx = 0; dx < w; dx++) {
    for (let dy = 0; dy < h; dy++) world.set(x + dx, y + dy, kind)
  }
}

function path(world: World, kind: M, size: number, points: Profile) {
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1], [tx, ty] = points[i]
    stroke(world, { x, y }, { x: tx, y: ty }, size, kind)
  }
}

function island(world: World, ridge: Profile, base: Profile) {
  for (let x = ridge[0][0]; x <= ridge[ridge.length - 1][0]; x++) {
    const rough = Math.round(1.35 * Math.sin(x * 0.73) + Math.cos(x * 0.27))
    const top = heightAt(ridge, x) + rough
    const bottom = Math.max(top + 4, heightAt(base, x) - rough)
    box(world, M.Stone, x, top, 1, bottom - top + 1)
  }
  // A few broken-off pieces of the floating shelf.
  for (const [x, r] of [[33, 3], [54, 2], [76, 4], [93, 1], [125, 2], [200, 3], [240, 2], [269, 4], [282, 2], [293, 1]]) {
    const y = heightAt(base, x) + 10 + x % 7
    stroke(world, { x, y }, { x, y }, r * 2, M.Stone)
  }
}

function fill(world: World, kind: M, left: number, right: number, level: number) {
  for (let x = left; x <= right; x++) {
    for (let y = level; y < HEIGHT && world.get(x, y) === M.Empty; y++) world.set(x, y, kind)
  }
}

function tuft(world: World, x: number, y: number, h: number) {
  for (const dx of [-1, -0.5, 0, 0.5, 1]) {
    path(world, M.Plant, 2, [[x, y], [x + Math.round(h * dx * 0.65), y - Math.round(h * (1 - 0.5 * Math.abs(dx)))]])
  }
}

function palm(world: World, x: number, y: number, lean: number, h: number) {
  const top = y - h, crown = x + lean
  path(world, M.Wood, 4, [[x, y], [x + Math.round(lean / 3), top + 12], [crown, top]])
  for (const d of [-1, 1]) {
    for (let tier = 0; tier < 3; tier++) {
      const reach = Math.round(h * (tier === 1 ? 0.68 : 0.49))
      for (let n = 0; n < reach; n++) {
        const t = n / reach
        const drop = Math.round(26 * t * t - (36 - tier * 12 + d * 2) * t)
        box(world, M.Plant, crown + n * d, top + drop, 2, n === reach - 1 ? 1 : 3 + n % 3)
      }
    }
  }
}

function camp(world: World) {
  const ledge: Profile = [
    [16, 97], [24, 90], [32, 93], [41, 104], [71, 108], [86, 118], [105, 117],
    [132, 141], [158, 151], [176, 154], [199, 145], [208, 137], [220, 133],
    [227, 109], [242, 101], [245, 90], [283, 90], [291, 86], [302, 100],
  ]
  const base: Profile = [
    [16, 101], [26, 117], [36, 117], [50, 140], [66, 128], [84, 150], [102, 146],
    [120, 162], [135, 158], [159, 177], [176, 166], [192, 168], [212, 151],
    [225, 153], [241, 129], [256, 139], [270, 122], [284, 122], [302, 103],
  ]
  const dune: Profile = [
    [25, 94], [45, 75], [51, 73], [66, 58], [70, 58], [97, 85],
    [106, 91], [112, 93], [170, 151],
  ]
  island(world, ledge, base)
  for (let x = 25; x <= 170; x++) fill(world, M.Sand, x, x, heightAt(dune, x))
  fill(world, M.Water, 96, 230, 115)
  palm(world, 78, 73, -13, 38)
  palm(world, 95, 88, 10, 25)
  for (const [x, y, h] of [[23, 93, 10], [78, 70, 7], [104, 92, 9], [130, 113, 8], [229, 108, 12], [291, 88, 14]]) {
    tuft(world, x, y, h)
  }
  // A pier and a tapered wood pile; the fire has no permanent emitter.
  for (const x of [180, 207, 234]) {
    box(world, M.Wood, x, 88, 4, x === 234 ? 16 : 35)
    if (x !== 234) {
      path(world, M.Wood, 3, [[x + 3, 114], [x + 15, 102]])
      path(world, M.Wood, 1, [[x + 3, 90], [x + 14, 94], [x + 18, 94], [x + 27, 90]])
    }
  }
  box(world, M.Wood, 175, 100, 65, 5)
  box(world, M.Stone, 244, 90, 40, 4)
  for (let row = 0; row < 5; row++) box(world, M.Wood, 245 + row * 3, 86 - row * 4, 38 - row * 6, 4)
  for (let x = 257; x < 271; x++) {
    for (let y = 69; y >= 58 + Math.abs(x - 263); y--) world.set(x, y, M.Fire)
  }
}

function lava(world: World) {
  island(world, [
    [10, 113], [25, 85], [37, 91], [44, 107], [66, 107], [74, 73], [83, 61], [89, 37], [104, 41],
    [116, 84], [125, 92], [132, 131], [147, 152], [185, 153], [206, 143], [231, 112], [237, 86],
    [255, 96], [278, 99], [294, 57], [309, 99],
  ], [
    [10, 114], [25, 131], [39, 125], [60, 154], [79, 138], [100, 164], [122, 153], [141, 170],
    [163, 182], [184, 168], [198, 175], [230, 147], [247, 154], [267, 128], [282, 137], [309, 101],
  ])
  fill(world, M.Oil, 30, 72, 93)
  fill(world, M.Lava, 125, 235, 112)
  fill(world, M.Water, 238, 295, 79)
  // A cracked caldera, glowing seams and an initial cascade into the lake.
  path(world, M.Lava, 5, [[93, 39], [100, 58], [97, 67], [112, 89], [110, 102], [138, 136]])
  path(world, M.Lava, 2, [[97, 67], [87, 84], [91, 95], [80, 115], [83, 127]])
  path(world, M.Lava, 2, [[159, 146], [163, 161], [173, 168]])
  box(world, M.Lava, 91, 38, 12, 7)
  for (let x = 92; x <= 101; x++) box(world, M.Fire, x, 28 + x % 6, 1, 11)
  path(world, M.Water, 5, [[250, 81], [235, 81], [228, 87], [226, 104], [222, 114]])
  for (const [x, y] of [[147, 92], [159, 103], [184, 84], [193, 96]]) {
    path(world, M.Stone, 6, [[x, y + 5], [x + 2, 135]])
    path(world, M.Stone, 3, [[x, y], [x, y + 12]])
  }
  for (let x = 249; x < 288; x++) {
    const top = 58 + Math.abs(269 - x)
    box(world, M.Sand, x, top, 1, 79 - top)
  }
  box(world, M.Wood, 15, 85, 24, 4)
  for (const x of [17, 27]) box(world, M.TNT, x, 76, 9, 9)
  box(world, M.TNT, 22, 67, 9, 9)
  for (const x of [282, 298]) tuft(world, x, 74, 11)
}

function rain(world: World) {
  island(world, [
    [10, 110], [18, 96], [48, 132], [65, 134], [83, 116], [97, 127], [106, 130], [216, 130],
    [233, 115], [248, 140], [281, 134], [301, 98], [310, 112],
  ], [
    [10, 111], [24, 135], [49, 157], [61, 153], [81, 166], [109, 151], [139, 179], [157, 168],
    [176, 182], [203, 163], [226, 157], [241, 170], [270, 155], [291, 142], [310, 113],
  ])
  // The glass-lined catch basins survive after the exposed timbers dissolve.
  path(world, M.Glass, 3, [[19, 103], [43, 139], [70, 139], [82, 119]])
  path(world, M.Glass, 3, [[234, 119], [247, 144], [279, 144], [302, 105]])
  fill(world, M.Acid, 30, 77, 121)
  fill(world, M.Acid, 240, 295, 123)
  for (const x of [30, 66, 248, 282]) box(world, M.Wood, x, 96, 4, 33)
  for (const x of [24, 242]) box(world, M.Wood, x, 98, 50, 4)

  // A real glass conservatory: hollow panes, rafters, a seed bed and a pond.
  box(world, M.Glass, 91, 128, 138, 5)
  for (const x of [98, 217]) box(world, M.Glass, x, 80, 5, 50)
  for (const x of [104, 211]) box(world, M.Wood, x, 82, 4, 46)
  path(world, M.Wood, 3, [[101, 85], [160, 51], [218, 85]])
  box(world, M.Wood, 99, 81, 120, 3)
  for (const x of [120, 140, 160, 180, 200]) {
    const top = 49 + Math.round(Math.abs(160 - x) * 0.55)
    box(world, M.Glass, x, top, 2, 81 - top)
  }
  path(world, M.Glass, 5, [[87, 83], [160, 43], [233, 83]])
  for (const x of [85, 221]) {
    box(world, M.Glass, x, 85, 14, 3)
    box(world, M.Glass, x, 79, 3, 8)
    box(world, M.Glass, x + 11, 79, 3, 8)
  }
  for (const x of [109, 181]) {
    box(world, M.Wood, x, 121, 29, 7)
    box(world, M.Sand, x + 2, 118, 25, 3)
    for (const dx of [5, 14, 22]) tuft(world, x + dx, 118, 11 + dx % 7)
  }
  box(world, M.Water, 138, 121, 43, 7)
  palm(world, 164, 127, -6, 30)
  tuft(world, 145, 122, 9)
  tuft(world, 176, 122, 8)
  // Finite rain, not an invisible emitter. The same scene always starts with the same drops.
  for (let n = 0; n < 145; n++) {
    const x = 14 + (n * 67) % 292
    const y = 4 + (n * 37 + n * n) % (x < 85 || x > 235 ? 80 : 36)
    box(world, M.Acid, x, y, 1, 2 + n % 3)
  }
}

const presets = { camp, lava, rain }
export type SceneId = keyof typeof presets

export function loadScene(world: World, scene: SceneId = 'camp') {
  world.clear()
  presets[scene](world)
}
