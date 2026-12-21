type Effect = 'button' | 'gift' | 'combo' | 'error' | 'win' | 'lose' | 'bells' | 'throw'
export interface AudioSettings { music: number; effects: number }
export const defaultAudio: AudioSettings = { music: .28, effects: .62 }
const phrases: Record<Effect, number[]> = {
  button: [72], gift: [76, 81], combo: [72, 76, 79, 84], error: [48, 44],
  win: [67, 72, 76, 79, 84], lose: [64, 60, 55, 48], bells: [84, 91], throw: [45, 57],
}
const melody = [72, 0, 76, 79, 77, 76, 72, 0, 74, 77, 81, 79, 76, 0, 74, 0, 69, 72, 76, 74, 72, 69, 67, 0, 71, 74, 79, 77, 74, 71, 72, 0]
const bass = [48, 53, 50, 55, 45, 48, 55, 48]

class ArcadeAudio {
  private context: AudioContext | null = null
  private music: GainNode | null = null
  private effects: GainNode | null = null
  private timer: number | null = null
  private next = 0
  private step = 0
  private settings = defaultAudio

  set(settings: AudioSettings) {
    this.settings = settings
    if (this.music) this.music.gain.value = settings.music * .24
    if (this.effects) this.effects.gain.value = settings.effects * .24
  }

  async unlock() {
    if (document.hidden) return
    const WebAudio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!WebAudio) return
    if (!this.context) {
      this.context = new WebAudio()
      this.music = this.context.createGain()
      this.effects = this.context.createGain()
      this.music.connect(this.context.destination)
      this.effects.connect(this.context.destination)
      this.set(this.settings)
    }
    if (this.context.state !== 'running') await this.context.resume()
    if (this.timer === null && !document.hidden) {
      this.next = this.context.currentTime + .05
      this.timer = window.setInterval(() => this.schedule(), 100)
      this.schedule()
    }
  }

  suspend() {
    if (this.timer !== null) window.clearInterval(this.timer)
    this.timer = null
    return this.context?.suspend()
  }

  play(effect: Effect) {
    const ctx = this.context
    if (ctx?.state !== 'running' || !this.effects) return
    phrases[effect].forEach((note, index) => {
      this.note(note, ctx.currentTime + index * .075, effect === 'win' ? .34 : .18, this.effects!, effect === 'error' ? 'triangle' : 'sine')
    })
  }

  private schedule() {
    const ctx = this.context
    if (!ctx || !this.music || ctx.state !== 'running') return
    if (this.next < ctx.currentTime) this.next = ctx.currentTime
    while (this.next < ctx.currentTime + .21) {
      const note = melody[this.step % melody.length]
      if (note) this.note(note, this.next, .46, this.music, 'sine')
      if (this.step % 4 === 0) this.note(bass[Math.floor(this.step / 4) % bass.length], this.next, .88, this.music, 'triangle', .45)
      this.next += .29
      this.step++
    }
  }

  private note(note: number, at: number, length: number, destination: GainNode, wave: OscillatorType, volume = .65) {
    if (!this.context) return
    const oscillator = this.context.createOscillator()
    const envelope = this.context.createGain()
    oscillator.type = wave
    oscillator.frequency.value = 440 * 2 ** ((note - 69) / 12)
    envelope.gain.setValueAtTime(.001, at)
    envelope.gain.exponentialRampToValueAtTime(volume, at + .016)
    envelope.gain.exponentialRampToValueAtTime(.001, at + length)
    oscillator.connect(envelope).connect(destination)
    oscillator.start(at)
    oscillator.stop(at + length + .01)
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect() }
  }
}

export const audio = new ArcadeAudio()
