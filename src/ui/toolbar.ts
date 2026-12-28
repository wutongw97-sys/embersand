import { Material } from '../sim/material'
import type { SceneId } from '../sim/scene'
import { icon, mountIcons } from './icons'
import { mountMaterials } from './materials'

interface Actions {
  step(): void
  reset(scene: SceneId): void
  clear(): void
  audio(enabled: boolean): Promise<void>
}

export interface Brush { size: number; kind: Material }

export function mountToolbar(actions: Actions) {
  mountIcons()
  const play = document.querySelector<HTMLButtonElement>('#play')!
  const audio = document.querySelector<HTMLButtonElement>('#audio')!
  const scenes = document.querySelectorAll<HTMLButtonElement>('[data-scene]')
  const status = document.querySelector<HTMLElement>('#status')!
  const dialog = document.querySelector('dialog')!
  const size = document.querySelector<HTMLInputElement>('#size')!
  const value = document.querySelector<HTMLOutputElement>('#value')!
  const fps = document.querySelector('#fps')!
  const count = document.querySelector('#count')!
  const formatter = new Intl.NumberFormat('zh-CN')
  const brush: Brush = { size: size.valueAsNumber, kind: Material.Sand }
  const select = mountMaterials(kind => { brush.kind = kind })
  let paused = false
  let scene: SceneId = 'camp'

  scenes.forEach(button => button.addEventListener('click', () => {
    scene = button.dataset.scene as SceneId
    scenes.forEach(item => item.setAttribute('aria-pressed', String(item === button)))
    actions.reset(scene)
  }))

  audio.addEventListener('click', async () => {
    const enabled = audio.getAttribute('aria-pressed') !== 'true'
    audio.disabled = true
    try {
      await actions.audio(enabled)
      audio.setAttribute('aria-pressed', String(enabled))
      audio.querySelector('i')!.innerHTML = icon(enabled ? 'volume' : 'muted')
      audio.querySelector('span')!.textContent = enabled ? '音效' : '静音'
      audio.title = enabled ? '关闭音效' : '开启音效'
    } catch {
      audio.title = '无法使用 Web Audio，请允许本页播放声音后重试'
    } finally {
      audio.disabled = false
    }
  })

  function setPaused(next: boolean) {
    paused = next
    play.querySelector('i')!.innerHTML = icon(paused ? 'play' : 'pause')
    play.querySelector('span')!.textContent = paused ? '继续' : '暂停'
    status.classList.toggle('paused', paused)
  }

  function step() {
    setPaused(true)
    actions.step()
  }

  function resize(delta: number) {
    size.valueAsNumber += delta
    brush.size = size.valueAsNumber
    value.value = `${brush.size} px`
    const progress = (brush.size - Number(size.min)) / (Number(size.max) - Number(size.min))
    size.style.setProperty('--progress', `${progress * 100}%`)
    document.documentElement.style.setProperty('--size', String(brush.size))
  }

  resize(0)
  size.addEventListener('input', () => resize(0))
  document.querySelector('#smaller')!.addEventListener('click', () => resize(-1))
  document.querySelector('#larger')!.addEventListener('click', () => resize(1))
  play.addEventListener('click', () => setPaused(!paused))
  document.querySelector('#step')!.addEventListener('click', step)
  document.querySelector('#reset')!.addEventListener('click', () => actions.reset(scene))
  document.querySelector('#clear')!.addEventListener('click', actions.clear)
  document.querySelector('#help')!.addEventListener('click', () => dialog.showModal())
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return
    const rect = dialog.getBoundingClientRect()
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
      dialog.close()
    }
  })

  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || dialog.open) return
    if (e.code === 'Space') {
      // A previous mouse click can leave focus on Clear or Step. Space must
      // control playback rather than repeat that action; Enter still activates it.
      e.preventDefault()
      if (!e.repeat) setPaused(!paused)
    } else if (e.key === '.') step()
    else if (e.key === '[') resize(-1)
    else if (e.key === ']') resize(1)
    else if (e.key === '?') dialog.showModal()
    else select(e.key)
  })

  return {
    brush, resize,
    get paused() { return paused || dialog.open },
    updateCount(n: number) { count.textContent = formatter.format(n) },
    updateFPS(n: number) { fps.textContent = String(n) },
  }
}
