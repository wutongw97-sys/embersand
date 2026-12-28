import type { Activity } from '../sim/world'

// A single looping noise buffer feeds four differently filtered envelopes.
// Every envelope releases itself, even when simulation ticks stop completely.
export class Soundscape {
  private readonly bus: GainNode
  private readonly sand: AudioParam
  private readonly fire: AudioParam
  private readonly crack: AudioParam
  private readonly hiss: AudioParam
  private lastBlast = -1

  static async open() {
    const ctx = new AudioContext()
    try {
      await ctx.resume()
      return new Soundscape(ctx)
    } catch (error) {
      void ctx.close()
      throw error
    }
  }

  private constructor(private readonly ctx: AudioContext) {
    this.bus = ctx.createGain()
    this.bus.gain.value = 0.65
    this.bus.connect(ctx.destination)
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    const noise = ctx.createBufferSource()
    noise.buffer = buffer
    noise.loop = true

    const band = (frequency: number, q: number) => {
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.value = frequency
      filter.Q.value = q
      const envelope = ctx.createGain()
      envelope.gain.value = 0
      noise.connect(filter).connect(envelope).connect(this.bus)
      return envelope.gain
    }
    this.sand = band(4600, 2.8)
    this.fire = band(280, 0.65)
    this.crack = band(1750, 1.1)
    this.hiss = band(7300, 0.85)
    noise.start()
  }

  play({ sand, fire, quench, explosions }: Activity) {
    const now = this.ctx.currentTime
    if (sand) swell(this.sand, 0.16 * level(sand, 95) * (0.62 + Math.random() * 0.38), now, 0.055)
    if (fire) {
      const amount = level(fire, 65)
      swell(this.fire, 0.25 * amount, now, 0.09)
      if (Math.random() < amount * 0.23) {
        this.crack.cancelScheduledValues(now)
        this.crack.setValueAtTime((0.14 + Math.random() * 0.34) * amount, now)
        this.crack.setTargetAtTime(0, now, 0.004 + Math.random() * 0.013)
      }
    }
    if (quench) swell(this.hiss, 0.29 * level(quench, 4), now, 0.16)
    if (explosions && now - this.lastBlast > 0.055) {
      this.lastBlast = now
      const pulse = this.ctx.createOscillator()
      const gain = this.ctx.createGain()
      pulse.frequency.setValueAtTime(148, now)
      pulse.frequency.exponentialRampToValueAtTime(36, now + 0.23)
      gain.gain.setValueAtTime(0, now)
      gain.gain.linearRampToValueAtTime(0.64 * level(explosions, 1.5), now + 0.005)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.43)
      pulse.connect(gain).connect(this.bus)
      pulse.start(now)
      pulse.stop(now + 0.44)
    }
  }

  close() {
    return this.ctx.close()
  }
}

function level(count: number, knee: number) {
  return Math.sqrt(count / (count + knee))
}

function swell(gain: AudioParam, value: number, now: number, release: number) {
  gain.cancelScheduledValues(now)
  gain.setTargetAtTime(value, now, 0.012)
  gain.setTargetAtTime(0, now + 0.035, release)
}
