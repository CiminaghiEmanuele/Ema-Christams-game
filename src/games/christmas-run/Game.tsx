import Phaser from 'phaser'
import { ArcadeScene, GROUND, H, Pool, W } from '../../engine/ArcadeScene'
import { PhaserCartridge } from '../../engine/PhaserCartridge'
import { fir, present, snowman, star } from '../../engine/sprites'
import { jumpAnticipationMs, landingMs } from '../../controllers/CharacterController'
import type { Pose } from '../../controllers/CharacterController'
import type { GameProps } from '../../types/arcade'
import { GRAVITY, JUMP_SPEED, nextObstacleGap, runnerSpeed, SLIDE_TIME } from './rules'

const playerX = 180
const floor = GROUND - 8
const kinds = ['pupazzo', 'tronco', 'stalattite'] as const
const powers = ['scudo', 'magnete', 'doppio', 'invincibile', 'vita'] as const
const powerNames = { scudo: 'Scudo', magnete: 'Magnete', doppio: 'Punti ×2', invincibile: 'Invincibilità', vita: 'Vita extra' }
const powerColor = { scudo: 0x76d7ff, magnete: 0xda9eff, doppio: 0xffa855, invincibile: 0x88e6bc, vita: 0xe97185 }
type Kind = typeof kinds[number] | typeof powers[number] | 'regalo'
type Entity = { active: boolean; kind: Kind; x: number; y: number; tested: boolean }

class Runner extends ArcadeScene {
  protected readonly actions = ['run', 'jump', 'slide'] as const
  private readonly items = new Pool<Entity>(50, () => ({ active: false, kind: 'regalo', x: 0, y: 0, tested: false }))
  private distance = 0
  private nextGate = 230
  private level = 0
  private y = floor
  private vy = 0
  private windUp = 0
  private landing = 0
  private sliding = 0
  private finger: number | null = null
  private gifts = 0
  private powerCount = 0
  private shield = false
  private timePower: Partial<Record<typeof powers[number], number>> = {}

  protected pointerDown(p: { y: number }) { this.finger = p.y }
  protected pointerMove(p: { y: number }) {
    if (this.finger !== null && p.y - this.finger > 37) { this.slide(); this.finger = null }
  }
  protected pointerUp(p: { y: number }) {
    if (this.finger !== null) {
      if (p.y - this.finger > 37) this.slide()
      else this.jump()
    }
    this.finger = null
  }
  protected cancelPointer() { this.finger = null }

  private jump() {
    if (this.y === floor && this.sliding <= 0 && this.windUp <= 0) {
      this.windUp = jumpAnticipationMs / 1000
      this.landing = 0
    }
  }
  private slide() {
    if (this.y === floor && this.windUp <= 0 && this.sliding <= 0) this.sliding = SLIDE_TIME
  }
  private spawn(kind: Kind, x: number, y: number) {
    const entity = this.items.take()
    if (entity) Object.assign(entity, { kind, x, y, tested: false })
  }
  private powered(kind: typeof powers[number]) { return (this.timePower[kind] ?? 0) > this.elapsed }
  protected metrics() { return { gifts: this.gifts, powers: this.powerCount } }
  protected status() {
    const active = powers.filter(key => key === 'scudo' ? this.shield : this.powered(key)).map(key => powerNames[key])
    return active.join(' · ')
  }

  protected step(dt: number) {
    const k = this.keys
    if (k && (Phaser.Input.Keyboard.JustDown(k.space) || Phaser.Input.Keyboard.JustDown(k.up))) this.jump()
    if (k && Phaser.Input.Keyboard.JustDown(k.down)) this.slide()
    if (this.windUp > 0) {
      this.windUp -= dt
      if (this.windUp <= 0) this.vy = -JUMP_SPEED
    }
    if (this.vy !== 0 || this.y < floor) {
      this.vy += GRAVITY * dt
      this.y += this.vy * dt
      if (this.y >= floor) { this.y = floor; this.vy = 0; this.landing = landingMs / 1000 }
    }
    this.landing -= dt
    this.sliding -= dt
    const speed = runnerSpeed(this.elapsed)
    this.distance += speed * dt
    this.score += dt * 20
    if (this.distance >= this.nextGate) {
      const obstacle = kinds[Math.floor(this.random() * kinds.length)]
      const x = W + 30
      this.spawn(obstacle, x, floor)
      for (let i = 0; i < 3; i++) this.spawn('regalo', x - 92 - 41 * i, floor - (obstacle === 'stalattite' ? 34 : 54 + 8 * i))
      if (++this.level % 3 === 0) this.spawn(powers[Math.floor(this.random() * powers.length)], x + 160, floor - 43)
      this.nextGate += nextObstacleGap(this.random())
    }
    for (const item of this.items.items) {
      if (!item.active) continue
      item.x -= speed * dt
      if (item.x < -60) { item.active = false; continue }
      const kind = item.kind
      if (kind === 'pupazzo' || kind === 'tronco' || kind === 'stalattite') {
        const inBody = Math.abs(item.x - playerX) < (kind === 'tronco' ? 46 : 41)
        const collision = kind === 'stalattite' ? this.sliding <= 0 : this.y > floor - (kind === 'pupazzo' ? 63 : 37)
        if (inBody && collision && !item.tested) {
          item.tested = true
          if (this.powered('invincibile')) this.burst(item.x, floor - 32, 0x98f6c8)
          else if (this.shield) { this.shield = false; this.burst(playerX, floor - 33, 0x7ff3ff); this.options.react('bonus') }
          else this.hit()
        }
        if (item.x < playerX - 51 && !item.tested) {
          this.score += 42
          item.tested = true
        }
        continue
      }
      const magnet = kind === 'regalo' && this.powered('magnete') && Math.abs(item.x - playerX) < 145
      if (magnet) item.y += (this.y - 42 - item.y) * Math.min(1, dt * 12)
      if (Math.abs(item.x - playerX) < (magnet ? 108 : 37) && Math.abs(item.y - (this.y - 43)) < 46) {
        item.active = false
        if (kind === 'regalo') {
          this.gifts++
          this.collect((96 + Math.min(5, this.combo) * 13) * (this.powered('doppio') ? 2 : 1), item.x, item.y, 0xffd87d, false, false)
        } else {
          this.powerCount++
          if (kind === 'scudo') this.shield = true
          else if (kind === 'vita') this.lives = Math.min(5, this.lives + 1)
          else this.timePower[kind] = this.elapsed + (kind === 'invincibile' ? 6 : 9)
          this.collect(215, item.x, item.y, powerColor[kind], true, false)
        }
      } else if (kind === 'regalo' && item.x < playerX - 43 && !item.tested) {
        item.tested = true
        this.combo = 0
      }
    }
  }

  protected paint() {
    const g = this.gfx.clear()
    this.fg.clear()
    this.art.setDisplaySize(W + 90, H).setX(this.reduced ? -32 : -32 - Math.sin(this.distance * .00042) * 26)
    g.fillStyle(0x151e42, .1).fillRect(0, 0, W, H)
    for (let layer = 0; layer < 3; layer++) {
      const space = [171, 125, 192][layer]
      const shift = (this.distance * [.13, .28, .55][layer]) % space
      const base = [313, 389, 425][layer]
      for (let i = 0; i < Math.ceil(W / space) + 2; i++) {
        const x = i * space - shift + layer * 48
        fir(g, x, base, 55 + layer * 24 + i % 3 * 12, [0x49648d, 0x31577e, 0x205064][layer])
      }
    }
    g.fillStyle(0xe1efff).fillRect(0, floor - 5, W, H - floor + 5)
    g.fillStyle(0xf8fcff).fillRect(0, floor - 7, W, 8)
    g.fillStyle(0xb2c7e5).fillRect(0, floor + 43, W, 21)
    g.lineStyle(1, 0x88abd2, .58).lineBetween(0, floor + 45, W, floor + 45).lineBetween(0, floor + 58, W, floor + 58)
    for (let x = 0; x <= W + 145; x += 145) {
      const p = x - this.distance % 145
      g.fillStyle(0xa1c0de, .6).fillEllipse(p + 28, floor + 15, 40, 5)
      g.fillStyle(0xffffff, .65).fillEllipse(p + 62, floor + 49, 75, 7)
    }
    g.fillStyle(0x245180, .27).fillEllipse(playerX, floor + 1, 100 - (floor - this.y) * .29, 13)
    if (this.shield || this.powered('invincibile')) {
      g.lineStyle(3, this.shield ? 0x91efff : 0xa2facf, .78).strokeCircle(playerX, this.y - 54, 64)
      g.fillStyle(this.shield ? 0x91efff : 0xa2facf, .15).fillCircle(playerX, this.y - 54, 64)
    }
    for (const item of this.items.items) {
      if (!item.active) continue
      const { x, y, kind } = item
      if (kind === 'pupazzo') snowman(g, x, floor + 1, 78)
      else if (kind === 'tronco') {
        g.fillStyle(0x79516b).fillRoundedRect(x - 32, y - 33, 64, 35, 13)
        g.fillStyle(0xa17a82).fillCircle(x + 24, y - 15, 16)
        g.lineStyle(2, 0xceaba2).strokeCircle(x + 24, y - 15, 9)
        g.fillStyle(0xd8edf9).fillRoundedRect(x - 34, y - 37, 61, 9, 4)
      } else if (kind === 'stalattite') {
        g.fillStyle(0x85b0d6).fillRoundedRect(x - 29, y - 177, 58, 17, 4)
        for (let i = -1; i <= 1; i++) {
          g.fillStyle(0xd0f5ff).fillTriangle(x + i * 18 - 10, y - 164, x + i * 18 + 11, y - 164, x + i * 18, y - 52 - Math.abs(i) * 15)
          g.fillStyle(0x8ac7ee).fillTriangle(x + i * 18, y - 164, x + i * 18 + 11, y - 164, x + i * 18, y - 52 - Math.abs(i) * 15)
        }
      } else if (kind === 'regalo') present(g, x, y, 0xe65c70, 28)
      else star(g, x, y, 18, powerColor[kind])
    }
    const pose: Pose = this.sliding > 0 ? 'Sliding' : this.windUp > 0 || this.vy < 0 ? 'Jumping' :
      this.vy > 0 ? 'Falling' : this.landing > 0 ? 'Landing' : 'Running'
    this.ema(playerX, this.y, 139, pose, 1)
  }
}

export default function Game(props: GameProps) {
  return <PhaserCartridge Scene={Runner} duration={120} props={props} label="Pista di Christmas Run" />
}
