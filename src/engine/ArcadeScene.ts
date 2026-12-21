import Phaser from 'phaser'
import { audio } from '../audio/chimes'
import { CharacterController, poseNames, poseUrl } from '../controllers/CharacterController'
import type { Pose, PoseGroup } from '../controllers/CharacterController'
import type { GameHud, GameResult, Metrics, Reaction } from '../types/arcade'
import { normalizeScore, seededRandom } from './rules'

export const W = 960
export const H = 510
export const GROUND = 431
type P = Pick<Phaser.Input.Pointer, 'x' | 'y'>
export type Keys = Record<'left' | 'right' | 'up' | 'down' | 'space' | 'a' | 'd' | 'w' | 's', Phaser.Input.Keyboard.Key>
export interface SceneOptions {
  seed: number
  duration: number
  updateHud: (hud: GameHud) => void
  react: (reaction: Reaction) => void
  finish: (result: GameResult) => void
  ready: () => void
  loadError: () => void
}

interface Particle { x: number; y: number; vx: number; vy: number; color: number; age: number }
export class Pool<T extends { active: boolean }> {
  readonly items: T[]
  constructor(size: number, factory: () => T) {
    this.items = Array.from({ length: size }, factory)
  }
  take(): T | undefined {
    const entity = this.items.find(item => !item.active)
    if (entity) entity.active = true
    return entity
  }
}

export abstract class ArcadeScene extends Phaser.Scene {
  protected elapsed = 0
  protected deadline: number
  protected score = 0
  protected lives = 3
  protected combo = 0
  protected maxCombo = 0
  protected noHitUntil = 0
  protected readonly reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  protected readonly random: () => number
  protected readonly character = new CharacterController()
  protected readonly actions: readonly PoseGroup[] = []
  protected gfx!: Phaser.GameObjects.Graphics
  protected fg!: Phaser.GameObjects.Graphics
  protected art!: Phaser.GameObjects.Image
  protected sprite!: Phaser.GameObjects.Image
  protected keys!: Keys
  private nextHud = -1
  private stopped = false
  private ending: { won: boolean; time: number } | null = null
  private particles: Particle[] = Array.from({ length: 86 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, color: 0, age: 0 }))
  private particleCursor = 0
  private snow = Array.from({ length: 45 }, (_, i) => ({ x: i * 137.9 % W, y: i * 89.7 % H, r: 1 + i % 3 * .55 }))

  constructor(protected readonly options: SceneOptions) {
    super('arcade')
    this.deadline = options.duration
    this.random = seededRandom(options.seed)
  }

  preload() {
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, this.options.loadError)
    this.load.svg('paesaggio', '/assets/environment/foresta.svg')
    for (const file of poseNames(['idle', 'hit', 'win', 'gameOver', ...this.actions])) this.load.image(`ema-${file}`, poseUrl(file))
  }

  create() {
    this.art = this.add.image(0, 0, 'paesaggio').setOrigin(0, 0).setDisplaySize(W, H)
    this.gfx = this.add.graphics()
    this.sprite = this.add.image(0, 0, 'ema-pronto').setOrigin(224 / 448, 440 / 448).setVisible(false)
    this.fg = this.add.graphics()
    const key = Phaser.Input.Keyboard.KeyCodes
    if (this.input.keyboard) {
      this.keys = this.input.keyboard.addKeys({
        left: key.LEFT, right: key.RIGHT, up: key.UP, down: key.DOWN,
        space: key.SPACE, a: key.A, d: key.D, w: key.W, s: key.S,
      }, false) as Keys
      const capture = (event: KeyboardEvent) => {
        const target = event.target
        if (target instanceof Element && target.closest('dialog, input, select, button, a')) return
        if (['Space', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault()
      }
      this.input.keyboard.on('keydown', capture)
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.keyboard?.off('keydown', capture))
    }
    const pointer = (handler: (pointer: P) => void) => (event: Phaser.Input.Pointer) => {
      if (!this.ending) handler.call(this, event)
    }
    this.input.on('pointerdown', pointer(this.pointerDown))
    this.input.on('pointermove', pointer(this.pointerMove))
    this.input.on('pointerup', pointer(this.pointerUp))
    this.input.on('pointerupoutside', () => this.cancelPointer())
    this.initGame()
    this.paint()
    this.emitHud()
    this.options.ready()
  }

  update(_time: number, delta: number) {
    if (this.stopped) return
    const dt = Math.min(delta / 1000, .049)
    this.elapsed += dt
    if (!this.ending) {
      this.step(dt)
      if (!this.ending && (this.lives <= 0 || this.elapsed >= this.deadline)) this.end(this.lives > 0 && this.timeVictory())
    } else if (this.elapsed >= this.ending.time) {
      this.stopped = true
      this.options.finish({
        score: normalizeScore(this.score + (this.ending.won ? this.winBonus() : 0)),
        won: this.ending.won,
        metrics: { combo: this.maxCombo, hearts: this.lives, seconds: Math.min(this.deadline, Math.floor(this.elapsed)), ...this.metrics() },
      })
      return
    }
    this.paint()
    this.paintParticles(dt)
    if (this.elapsed >= this.nextHud) this.emitHud()
  }

  protected end(won: boolean) {
    if (this.ending) return
    this.ending = { won, time: this.elapsed + (this.reduced ? .08 : .6) }
    this.character.set(won ? 'Victory' : 'Defeat', this.ms, 0, true)
    this.options.react(won ? 'win' : 'gameOver')
  }

  private emitHud() {
    this.nextHud = this.elapsed + .1
    this.options.updateHud({ score: normalizeScore(this.score), seconds: Math.max(0, Math.ceil(this.deadline - this.elapsed)), duration: this.deadline, lives: this.lives, combo: this.combo, detail: this.status() })
  }

  protected get ms() { return this.elapsed * 1000 }
  protected status() { return '' }
  protected metrics(): Metrics { return {} }
  protected winBonus() { return 500 + this.lives * 170 }
  protected timeVictory() { return true }
  protected initGame() {}
  protected pointerDown(_pointer: P) { void _pointer }
  protected pointerMove(_pointer: P) { void _pointer }
  protected pointerUp(_pointer: P) { void _pointer }
  protected cancelPointer() {}
  protected abstract paint(): void
  protected abstract step(dt: number): void

  protected axis() {
    const k = this.keys
    if (!k) return { x: 0, y: 0 }
    return { x: Number(k.right.isDown || k.d.isDown) - Number(k.left.isDown || k.a.isDown), y: Number(k.down.isDown || k.s.isDown) - Number(k.up.isDown || k.w.isDown) }
  }

  protected ema(x: number, y: number, size: number, state: Pose, facing = 0) {
    this.character.set(state, this.ms, facing)
    const frame = this.character.frame(this.ms)
    this.sprite.setVisible(true).setPosition(x, y).setDisplaySize(size, size).setFlipX(frame.flip)
    const key = `ema-${frame.file}`
    if (this.sprite.texture.key !== key) this.sprite.setTexture(key).setDisplaySize(size, size)
    this.sprite.setAlpha(this.elapsed < this.noHitUntil && !this.ending && !this.reduced && Math.sin(this.elapsed * 27) < -.25 ? .49 : 1)
  }

  protected hit() {
    if (this.elapsed < this.noHitUntil) return false
    this.noHitUntil = this.elapsed + 1.65
    this.lives--
    this.combo = 0
    this.character.set('Hit', this.ms, 0, true)
    this.options.react('hit')
    return true
  }

  protected collect(points: number, x: number, y: number, color: number, bonus = false, pose = true) {
    this.combo++
    this.maxCombo = Math.max(this.maxCombo, this.combo)
    this.score += points
    this.burst(x, y, color, this.combo % 4 === 0 ? 26 : bonus ? 21 : 13)
    if (pose) this.character.set('Collecting', this.ms, 0, true)
    if (this.combo % 4 === 0) this.options.react('combo')
    else if (bonus) this.options.react('bonus')
    else audio.play('gift')
  }

  protected burst(x: number, y: number, color: number, count = 15) {
    if (this.reduced) return
    for (let i = 0; i < count; i++) {
      const dot = this.particles[this.particleCursor++ % this.particles.length]
      const angle = i * 2.4
      Object.assign(dot, { x, y, color, age: .46 + i % 3 * .09, vx: 24 * (i % 5 + 2) * Math.cos(angle), vy: 21 * (i % 6 + 3) * Math.sin(angle) })
    }
  }

  private paintParticles(dt: number) {
    for (const dot of this.particles) {
      if (dot.age <= 0) continue
      dot.age -= dt
      dot.x += dot.vx * dt
      dot.y += dot.vy * dt
      dot.vy += 200 * dt
      const alpha = Math.min(1, dot.age * 2.5)
      const r = dot.age * 5
      this.fg.fillStyle(dot.color, alpha).fillTriangle(dot.x - r, dot.y, dot.x, dot.y - r, dot.x + r, dot.y)
        .fillTriangle(dot.x - r, dot.y, dot.x, dot.y + r, dot.x + r, dot.y)
      this.fg.fillStyle(0xfff8dd, alpha).fillCircle(dot.x, dot.y, 1.2)
    }
    for (const dot of this.snow) {
      const motion = this.reduced ? 0 : this.elapsed
      const x = (dot.x + motion * (8 + dot.r * 6) + Math.sin(motion + dot.y) * dot.r * 2 + W) % W
      const y = (dot.y + motion * (13 + dot.r * 12)) % H
      this.fg.fillStyle(0xe2f7ff, .29 + dot.r * .13).fillCircle(x, y, dot.r)
    }
  }

  wake() {
    Object.values(this.keys ?? {}).forEach(key => key.reset())
    this.cancelPointer()
    this.scene.resume()
  }
}
