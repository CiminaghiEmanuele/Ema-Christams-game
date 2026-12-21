import mapping from '../config/ema-eventi.json'
import type { Reaction } from '../types/arcade'

export const faceUrl = (reaction: Reaction) => `/assets/characters/ema/volti/${mapping[reaction]}`
export const faces = Object.values(mapping).map(file => `/assets/characters/ema/volti/${file}`)

export class AvatarReactionController {
  private until = 0
  private activity = 0
  private temporary: Reaction = 'playing'

  constructor(now = performance.now()) { this.activity = now }

  touch(now: number) { this.activity = now }

  react(reaction: Reaction, now: number) {
    this.temporary = reaction
    this.until = now + (reaction === 'hit' ? 1200 : 1500)
    this.touch(now)
  }

  current(seconds: number, duration: number, now: number): Reaction {
    if (now < this.until) return this.temporary
    if (duration > 0 && seconds <= 10) return 'lowTime'
    return now - this.activity > 18000 ? 'inactive' : 'playing'
  }
}
