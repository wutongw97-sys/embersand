import { Soundscape } from './audio/sound'
import { PixelRenderer } from './render/canvas'
import { TICKS_PER_SECOND } from './sim/material'
import { loadScene } from './sim/scene'
import { World } from './sim/world'
import { bindInput } from './ui/input'
import { mountToolbar } from './ui/toolbar'
import './ui/style.css'

const world = new World()
const canvas = document.querySelector<HTMLCanvasElement>('#world')!
const renderer = new PixelRenderer(canvas, document.querySelector('#glow')!, document.querySelector('#mist')!)
let sound: Soundscape | undefined
let dirty = true

function step() {
  world.step()
  sound?.play(world.activity)
  dirty = true
}

const ui = mountToolbar({
  step,
  clear() { world.clear(); dirty = true },
  reset(scene) { loadScene(world, scene); dirty = true },
  async audio(enabled) {
    if (enabled) sound = await Soundscape.open()
    else {
      const previous = sound
      sound = undefined
      await previous?.close()
    }
  },
})
const pour = bindInput(canvas, world, ui.brush, ui.resize, () => { dirty = true })
loadScene(world)

const interval = 1000 / TICKS_PER_SECOND
let last = 0
let sample = 0
let frames = 0
let elapsed = 0
let lastCount = -1

function frame(now: number) {
  // Exclude page loads and background-tab time from the sample.
  if (!last || now - last > 500) {
    last = sample = now
    frames = 0
  }
  elapsed = ui.paused ? 0 : elapsed + Math.min(now - last, interval * 5)
  last = now
  while (elapsed >= interval) {
    pour()
    step()
    elapsed -= interval
  }
  if (dirty) {
    renderer.render(world)
    if (world.count !== lastCount) {
      ui.updateCount(world.count)
      lastCount = world.count
    }
    dirty = false
  }
  frames++
  if (now - sample >= 500) {
    ui.updateFPS(Math.round(frames * 1000 / (now - sample)))
    sample = now
    frames = 0
  }
  requestAnimationFrame(frame)
}

requestAnimationFrame(frame)
