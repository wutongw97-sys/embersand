import { SEED_SPACING, stroke, type Point } from '../sim/brush'
import { HEIGHT, Material, WIDTH } from '../sim/material'
import type { World } from '../sim/world'
import type { Brush } from './toolbar'

export function bindInput(canvas: HTMLCanvasElement, world: World, brush: Brush,
  resize: (delta: number) => void, invalidate: () => void) {
  const cursor = document.querySelector<HTMLElement>('#cursor')!
  let pointer: number | undefined
  let last: Point
  let erasing = false
  let seeded = false

  function locate(e: PointerEvent) {
    const bounds = canvas.getBoundingClientRect()
    const x = (e.clientX - bounds.left) / bounds.width
    const y = (e.clientY - bounds.top) / bounds.height
    cursor.hidden = e.pointerType === 'touch' || x < 0 || x >= 1 || y < 0 || y >= 1
    cursor.style.left = `${x * 100}%`
    cursor.style.top = `${y * 100}%`
    cursor.style.width = brush.kind === Material.Plant && !erasing ? `max(9px, ${100 / WIDTH}%)` : ''
    return { x: Math.floor(x * WIDTH), y: Math.floor(y * HEIGHT) }
  }

  function paint(to = last) {
    if (pointer === undefined) return
    // The simulation also calls paint every tick. Hold a seed stroke at its last drop.
    const planting = !erasing && brush.kind === Material.Plant
    if (planting && seeded && Math.max(Math.abs(to.x - last.x), Math.abs(to.y - last.y)) < SEED_SPACING) return
    seeded = planting
    stroke(world, last, to, brush.size, erasing ? Material.Empty : brush.kind)
    last = to
    invalidate()
  }

  canvas.addEventListener('pointerdown', e => {
    if (pointer !== undefined || (e.button !== 0 && e.button !== 2)) return
    e.preventDefault()
    pointer = e.pointerId
    canvas.setPointerCapture(pointer)
    erasing = e.button === 2
    seeded = false
    last = locate(e)
    paint()
  })
  canvas.addEventListener('pointermove', e => {
    if (pointer !== undefined && e.pointerId !== pointer) return
    paint(locate(e))
  })
  canvas.addEventListener('pointerup', e => {
    if (e.pointerId !== pointer) return
    paint(locate(e))
    pointer = undefined
  })
  canvas.addEventListener('lostpointercapture', e => {
    if (e.pointerId === pointer) pointer = undefined
  })
  canvas.addEventListener('pointerleave', () => { cursor.hidden = true })
  canvas.addEventListener('contextmenu', e => e.preventDefault())
  canvas.addEventListener('wheel', e => {
    if (e.ctrlKey || e.metaKey) return
    e.preventDefault()
    resize(-Math.sign(e.deltaY))
  }, { passive: false })
  window.addEventListener('blur', () => { pointer = undefined; cursor.hidden = true })
  return () => paint()
}
