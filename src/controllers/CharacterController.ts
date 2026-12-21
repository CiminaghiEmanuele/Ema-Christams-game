import mapping from '../config/ema-azioni.json'

export type Pose = 'Idle' | 'Running' | 'Jumping' | 'Falling' | 'Landing' | 'Sliding' | 'Throwing' | 'Collecting' | 'Hit' | 'Victory' | 'Defeat'
export type PoseGroup = keyof typeof mapping
export const poseUrl = (file: string) => `/assets/characters/ema/pose/${file}.png`
export const poseNames = (groups: readonly PoseGroup[]) => [...new Set(groups.flatMap(group => mapping[group]))]
export const throwLaunchMs = 280
export const jumpAnticipationMs = 80
export const landingMs = 100

export class CharacterController {
  private state: Pose = 'Idle'
  private started = 0
  private facing = 1
  private overrideUntil = 0

  set(state: Pose, now: number, direction = this.facing, force = false) {
    if (direction !== 0) this.facing = Math.sign(direction)
    if (!force && (now < this.overrideUntil || this.state === 'Victory' || this.state === 'Defeat')) return
    if (this.state === state) return
    this.state = state
    this.started = now
    if (force) this.overrideUntil = now + (state === 'Hit' ? 390 : state === 'Collecting' ? 380 : state === 'Throwing' ? 420 : 0)
  }

  frame(now: number) {
    const elapsed = now - this.started
    let file: string
    switch (this.state) {
      case 'Running': file = mapping.run[Math.floor(elapsed * 9 / 1000) % mapping.run.length]; break
      case 'Jumping': file = mapping.jump[elapsed < jumpAnticipationMs ? 0 : 1]; break
      case 'Falling': file = mapping.jump[2]; break
      case 'Landing': file = mapping.jump[3]; break
      case 'Sliding': file = mapping.slide[0]; break
      case 'Throwing': file = mapping.throw[elapsed < 120 ? 0 : elapsed < throwLaunchMs ? 1 : 2]; break
      case 'Collecting': file = mapping.pickup[elapsed < 180 ? 0 : 1]; break
      case 'Hit': file = mapping.hit[0]; break
      case 'Victory': file = mapping.win[0]; break
      case 'Defeat': file = mapping.gameOver[0]; break
      default: file = mapping.idle[0]
    }
    return { file, flip: this.facing < 0 }
  }

  hand(x: number, y: number, size: number) {
    return { x: x + this.facing * (406 - 224) * size / 448, y: y - (440 - 182) * size / 448 }
  }
}
