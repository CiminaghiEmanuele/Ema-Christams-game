import Phaser from 'phaser'
import { audio } from '../../audio/chimes'
import { throwLaunchMs } from '../../controllers/CharacterController'
import { ArcadeScene, GROUND, H, Pool, W } from '../../engine/ArcadeScene'
import { PhaserCartridge } from '../../engine/PhaserCartridge'
import { clamp } from '../../engine/rules'
import { fir, present, snowman, star } from '../../engine/sprites'
import type { GameProps } from '../../types/arcade'

const covers = [
  { x: 124, y: 293, kind: 'tree' }, { x: 279, y: 332, kind: 'wall' },
  { x: 448, y: 225, kind: 'window' }, { x: 640, y: 318, kind: 'gift' },
  { x: 815, y: 285, kind: 'man' },
] as const
type Target = { active: boolean; lane: number; start: number; ttl: number; kind: 'fast' | 'slow' | 'gold' | 'friend' }
type Shot = { active: boolean; started: number; duration: number; sx: number; sy: number; x: number; y: number; enemy: boolean }
const emaX = 153
const emaY = 455
const emaSize = 144

class Snowball extends ArcadeScene {
  protected readonly actions = ['throw'] as const
  private readonly targets = new Pool<Target>(12, () => ({ active: false, lane: 0, start: 0, ttl: 0, kind: 'slow' }))
  private readonly shots = new Pool<Shot>(20, () => ({ active: false, started: 0, duration: 0, sx: 0, sy: 0, x: 0, y: 0, enemy: false }))
  private cursor = { x: 453, y: 199 }
  private nextTarget = .36
  private pressed: number | null = null
  private queued: { at: number; x: number; y: number; charge: number } | null = null
  private hits = 0
  private bossHp = 7
  private bossDefeated = false
  private bossAttack = 77

  protected pointerMove(p: { x: number; y: number }) { this.aim(p.x, p.y) }
  protected pointerDown(p: { x: number; y: number }) {
    this.aim(p.x, p.y)
    this.pressed = this.elapsed
  }
  protected pointerUp(p: { x: number; y: number }) {
    this.aim(p.x, p.y)
    if (this.pressed !== null) this.fire(this.elapsed - this.pressed)
    this.pressed = null
  }
  protected cancelPointer() { this.pressed = null }
  protected status() {
    return this.elapsed >= 70 ? `Gigante di neve: ${this.bossHp} / 7` : 'Evita gli amici con la sciarpa verde'
  }
  protected metrics() { return { hits: this.hits, boss: this.bossDefeated } }
  protected timeVictory() { return this.bossDefeated }
  protected winBonus() { return super.winBonus() + 1000 }

  private aim(x: number, y: number) { this.cursor = { x: clamp(x, 16, W - 16), y: clamp(y, 30, H - 18) } }
  private fire(held: number) {
    if (this.queued) return
    this.queued = { ...this.cursor, at: this.elapsed + throwLaunchMs / 1000, charge: clamp(held, 0, .8) }
    this.character.set('Throwing', this.ms, this.cursor.x - emaX, true)
  }
  private spawnShot(sx: number, sy: number, x: number, y: number, enemy: boolean, duration: number) {
    const shot = this.shots.take()
    if (shot) Object.assign(shot, { sx, sy, x, y, enemy, duration, started: this.elapsed })
  }
  private targetPoint(t: Target) {
    const cover = covers[t.lane]
    const age = this.elapsed - t.start
    const motion = Math.sin(age * (t.kind === 'fast' ? 7 : 3.2)) * (t.kind === 'fast' ? 29 : 14)
    return { x: cover.x + motion, y: cover.y - Math.min(53, age * 182, (t.ttl - age) * 190) }
  }
  private bossPoint() { return { x: 630 + Math.sin(this.elapsed * 1.65) * 113, y: 228 + Math.sin(this.elapsed * 1.9) * 12 } }

  protected step(dt: number) {
    const axis = this.axis()
    if (axis.x || axis.y) this.aim(this.cursor.x + axis.x * dt * 450, this.cursor.y + axis.y * dt * 366)
    if (this.keys && Phaser.Input.Keyboard.JustDown(this.keys.space)) this.fire(.4)
    if (this.queued && this.elapsed >= this.queued.at) {
      const hand = this.character.hand(emaX, emaY, emaSize)
      this.spawnShot(hand.x, hand.y, this.queued.x, this.queued.y, false, .31 - this.queued.charge * .22)
      this.queued = null
      audio.play('throw')
    }
    if (this.elapsed >= this.nextTarget && this.elapsed < 70) {
      const lanes = covers.map((_, i) => i).filter(i => !this.targets.items.some(t => t.active && t.lane === i))
      const target = lanes.length ? this.targets.take() : undefined
      if (target) {
        const roll = this.random()
        const kind = roll < .12 ? 'friend' : roll < .27 ? 'gold' : roll < .59 ? 'fast' : 'slow'
        Object.assign(target, { kind, lane: lanes[Math.floor(this.random() * lanes.length)], start: this.elapsed, ttl: kind === 'fast' ? 3.1 : kind === 'gold' ? 3.7 : 4.3 })
      }
      this.nextTarget = this.elapsed + Math.max(.61, 1.5 - this.elapsed * .012) + this.random() * .7
    }
    for (const target of this.targets.items) {
      if (!target.active || this.elapsed - target.start < target.ttl) continue
      target.active = false
      if (target.kind !== 'friend' && target.kind !== 'gold') {
        const cover = covers[target.lane]
        this.spawnShot(cover.x, cover.y - 32, emaX, emaY - 55, true, .69)
      }
    }
    if (!this.bossDefeated && this.elapsed >= this.bossAttack) {
      const b = this.bossPoint()
      this.spawnShot(b.x, b.y + 38, emaX, emaY - 55, true, .8)
      this.bossAttack = this.elapsed + 3.6
    }
    for (const shot of this.shots.items) {
      if (!shot.active || this.elapsed - shot.started < shot.duration) continue
      shot.active = false
      this.burst(shot.x, shot.y, 0xe6faff, 9)
      if (shot.enemy) { this.hit(); continue }
      if (this.elapsed >= 70 && !this.bossDefeated) {
        const boss = this.bossPoint()
        if (Math.hypot(shot.x - boss.x, shot.y - (boss.y + 31)) < 104) {
          this.bossHp--
          this.collect(250, shot.x, shot.y, 0xffd982, this.bossHp === 0, false)
          if (this.bossHp <= 0) { this.bossDefeated = true; this.end(true) }
          continue
        }
      }
      const target = this.targets.items.find(t => {
        if (!t.active || this.elapsed - t.start < .18 || this.elapsed - t.start > t.ttl - .12) return false
        const point = this.targetPoint(t)
        return Math.hypot(point.x - shot.x, point.y - shot.y) < (t.kind === 'fast' ? 36 : 42)
      })
      if (!target) { this.combo = 0; continue }
      target.active = false
      if (target.kind === 'friend') {
        this.score = Math.max(0, this.score - 220)
        this.combo = 0
        this.options.react('hit')
      } else {
        this.hits++
        this.collect((target.kind === 'gold' ? 490 : 205) + Math.min(9, this.combo) * 18, shot.x, shot.y, 0xffd98a, target.kind === 'gold', false)
      }
    }
  }
  protected paint() {
    const g = this.gfx.clear()
    const front = this.fg.clear()
    g.fillStyle(0x081b3a, .19).fillRect(0, 0, W, H)
    for (let i = 0; i < 13; i++) fir(g, i * 81 - 12, 272 + i % 3 * 13, 60 + i % 4 * 14, i % 2 ? 0x416084 : 0x365775)
    g.fillStyle(0x7e9cc5).fillEllipse(W / 2 - 28, 488, 1250, 473)
    g.fillStyle(0xa1bcdd).fillEllipse(W / 2 - 24, 495, 1150, 464)
    g.fillStyle(0xaac9ea).fillEllipse(W / 2, 460, 1150, 245)
    g.fillStyle(0xd5e9fb).fillEllipse(W / 2, 495, 1110, 202)
    for (const cover of covers) {
      if (cover.kind === 'window') {
        g.fillStyle(0xffd18a, .20).fillEllipse(cover.x + 2, cover.y + 65, 185, 35)
        g.fillStyle(0x435477, .32).fillEllipse(cover.x + 9, cover.y + 62, 136, 24)
        g.fillStyle(0x824b63).fillRoundedRect(cover.x - 57, cover.y - 94, 116, 154, 7)
        g.fillStyle(0x643d56).fillRoundedRect(cover.x + 28, cover.y - 90, 31, 145, 7)
        g.fillStyle(0x4a3d5b).fillTriangle(cover.x, cover.y - 119, cover.x - 72, cover.y - 82, cover.x + 73, cover.y - 82)
        g.fillStyle(0xf1f9ff).fillTriangle(cover.x, cover.y - 128, cover.x - 74, cover.y - 86, cover.x + 73, cover.y - 87)
        g.fillStyle(0xb6cdeb, .8).fillTriangle(cover.x, cover.y - 128, cover.x + 11, cover.y - 87, cover.x + 73, cover.y - 87)
        g.fillStyle(0xffbb69).fillRoundedRect(cover.x - 40, cover.y - 74, 80, 90, 12)
        g.fillStyle(0x503e68, .6).fillRoundedRect(cover.x - 34, cover.y - 68, 68, 83, 10)
        g.lineStyle(1, 0xeeb9a8, .25).lineBetween(cover.x - 31, cover.y - 44, cover.x + 31, cover.y - 44)
      }
    }
    for (const t of this.targets.items) {
      if (!t.active) continue
      const { x, y } = this.targetPoint(t)
      const color = t.kind === 'gold' ? 0xffbf59 : t.kind === 'friend' ? 0x5ecca0 : t.kind === 'fast' ? 0xbf6ace : 0xe76879
      g.fillStyle(0x263855, .41).fillCircle(x, y + 7, 28)
      g.fillStyle(color).fillRoundedRect(x - 24, y + 1, 48, 44, 14)
      g.fillStyle(0xf8c6a3).fillCircle(x, y, 19).fillTriangle(x - 15, y + 4, x - 15, y - 7, x - 29, y - 8).fillTriangle(x + 15, y + 4, x + 15, y - 7, x + 29, y - 8)
      g.fillStyle(color).fillTriangle(x - 21, y - 7, x + 18, y - 8, x + 8, y - 34).fillRoundedRect(x - 21, y - 10, 42, 7, 3)
      g.fillStyle(0x273350).fillCircle(x - 7, y, 2.4).fillCircle(x + 7, y, 2.4)
      g.lineStyle(2.5, 0x8f535b).lineBetween(x - 4, y + 9, x + 4, y + 9)
      if (t.kind === 'gold') star(g, x + 27, y - 20, 9)
      if (t.ttl - (this.elapsed - t.start) < .65 && t.kind !== 'friend' && t.kind !== 'gold') {
        g.fillStyle(0xed6173).fillRoundedRect(x - 2, y - 52, 5, 11, 2).fillCircle(x + .5, y - 37, 2.5)
      }
    }
    for (const cover of covers) {
      const { x, y } = cover
      if (cover.kind === 'tree') {
        fir(g, x - 38, y + 35, 110, 0x296870)
        g.fillStyle(0xf4fcff).fillEllipse(x + 12, y + 19, 74, 30)
      } else if (cover.kind === 'wall') {
        g.fillStyle(0x95bbdd).fillRoundedRect(x - 59, y - 3, 118, 51, 11)
        g.fillStyle(0xe2f4ff).fillRoundedRect(x - 63, y - 11, 125, 22, 9)
        g.lineStyle(2, 0x6e9bc2, .7).lineBetween(x - 50, y + 25, x + 50, y + 25)
      } else if (cover.kind === 'window') {
        g.fillStyle(0xffd195).fillRoundedRect(x - 46, y + 4, 92, 10, 4)
      } else if (cover.kind === 'gift') {
        present(g, x - 30, y + 13, 0x845aba, 53)
        present(g, x + 24, y + 18, 0xd9597e, 51)
      } else {
        snowman(g, x + 43, y + 51, 97)
        g.fillStyle(0xe6f5fe).fillEllipse(x, y + 22, 78, 33)
      }
    }
    if (this.elapsed >= 70 && !this.bossDefeated) {
      const boss = this.bossPoint()
      snowman(g, boss.x, boss.y + 127, 258, true)
      g.fillStyle(0x203356).fillRoundedRect(boss.x - 83, boss.y - 108, 166, 11, 4)
      g.fillStyle(0xfc829c).fillRoundedRect(boss.x - 82, boss.y - 107, 164 * this.bossHp / 7, 8, 4)
    }
    g.fillStyle(0x366189, .28).fillEllipse(emaX, GROUND + 25, 109, 13)
    this.ema(emaX, emaY, emaSize, 'Idle', (this.queued?.x ?? this.cursor.x) - emaX)
    for (const s of this.shots.items) {
      if (!s.active) continue
      const pct = clamp((this.elapsed - s.started) / s.duration, 0, 1)
      const x = s.sx + (s.x - s.sx) * pct
      const y = s.sy + (s.y - s.sy) * pct - Math.sin(pct * Math.PI) * 62
      front.fillStyle(s.enemy ? 0xffa9ba : 0x9cdafd, .73).fillCircle(x, y, 12)
      front.fillStyle(0xffffff).fillCircle(x - 1, y - 2, 8)
    }
    const { x, y } = this.cursor
    front.lineStyle(2, 0xf8fbff, .94).strokeCircle(x, y, 16)
    front.lineStyle(3, 0xffd482, .94).lineBetween(x - 23, y, x - 9, y).lineBetween(x + 9, y, x + 23, y).lineBetween(x, y - 23, x, y - 9).lineBetween(x, y + 9, x, y + 23)
    if (this.pressed !== null) front.lineStyle(5, 0x9bffcf).beginPath().arc(x, y, 23, -Math.PI / 2, Math.PI * (clamp((this.elapsed - this.pressed) / .8, 0, 1) * 2 - .5)).strokePath()
  }
}

export default function Game(props: GameProps) {
  return <PhaserCartridge Scene={Snowball} duration={90} props={props} label="Fortezza di Snowball Battle" />
}
