import { ArcadeScene, H, Pool, W } from '../../engine/ArcadeScene'
import { PhaserCartridge } from '../../engine/PhaserCartridge'
import { clamp } from '../../engine/rules'
import { fir, star } from '../../engine/sprites'
import type { GameProps } from '../../types/arcade'

const left = 89
const top = 123
const size = 63
const cols = 12
const rows = 5
const safe = new Set([12, 23, 29, 36, 47])
const blocks = new Set([9, 15, 21, 31, 38, 43, 52])
type Tile = { x: number; y: number; crack: number; hole: number; index: number }
type Crystal = { active: boolean; tile: number; shield: boolean; born: number }
type Ball = { active: boolean; x: number; y: number; vx: number; vy: number }

class Frozen extends ArcadeScene {
  protected readonly actions = ['run', 'pickup'] as const
  private readonly tiles: Tile[] = Array.from({ length: rows * cols }, (_, i) => ({
    x: left + i % cols * size, y: top + Math.floor(i / cols) * size, crack: Infinity, hole: Infinity, index: i,
  }))
  private readonly crystals = new Pool<Crystal>(12, () => ({ active: false, tile: 0, shield: false, born: 0 }))
  private readonly balls = new Pool<Ball>(16, () => ({ active: false, x: 0, y: 0, vx: 0, vy: 0 }))
  private x = left + size * 5.5
  private y = top + size * 2.5
  private vx = 0
  private vy = 0
  private joy: { x: number; y: number; dx: number; dy: number } | null = null
  private nextCrack = 1.45
  private nextBall = 4
  private nextCrystal = .6
  private crystalCount = 0
  private shieldUntil = 0

  protected pointerDown(p: { x: number; y: number }) { this.joy = { ...p, dx: 0, dy: 0 } }
  protected pointerMove(p: { x: number; y: number }) {
    if (!this.joy) return
    const dx = p.x - this.joy.x
    const dy = p.y - this.joy.y
    const mag = Math.max(47, Math.hypot(dx, dy))
    this.joy.dx = dx / mag
    this.joy.dy = dy / mag
  }
  protected pointerUp() { this.joy = null }
  protected cancelPointer() { this.joy = null }
  protected metrics() { return { crystals: this.crystalCount } }
  protected status() { return this.shieldUntil > this.elapsed ? 'Scudo attivo' : 'Le zone verdi restano stabili' }

  private tileAt(x: number, y: number) {
    const line = clamp(Math.floor((y - top) / size), 0, rows - 1)
    const col = clamp(Math.floor((x - left) / size), 0, cols - 1)
    return this.tiles[line * cols + col]
  }
  protected step(dt: number) {
    const keys = this.axis()
    const x = this.joy?.dx ?? keys.x
    const y = this.joy?.dy ?? keys.y
    const mag = Math.max(1, Math.hypot(x, y))
    this.vx = clamp((this.vx + x / mag * 454 * dt) * Math.exp(-(x ? 1.1 : 1.72) * dt), -258, 258)
    this.vy = clamp((this.vy + y / mag * 454 * dt) * Math.exp(-(y ? 1.1 : 1.72) * dt), -258, 258)
    const nextX = clamp(this.x + this.vx * dt, left + 12, left + cols * size - 12)
    const nextY = clamp(this.y + this.vy * dt, top + 13, top + rows * size - 13)
    if (!blocks.has(this.tileAt(nextX, this.y).index)) this.x = nextX
    else this.vx *= -.42
    if (!blocks.has(this.tileAt(this.x, nextY).index)) this.y = nextY
    else this.vy *= -.42
    this.score += 41 * dt
    if (this.elapsed >= this.nextCrack) {
      const candidates = this.tiles.filter(tile => !blocks.has(tile.index) && !safe.has(tile.index) && (tile.crack === Infinity || tile.hole + 5 < this.elapsed))
      const tile = candidates[Math.floor(this.random() * candidates.length)]
      if (tile) { tile.crack = this.elapsed; tile.hole = this.elapsed + Math.max(.95, 2.24 - this.elapsed * .013) }
      this.nextCrack = this.elapsed + Math.max(.26, 1.25 - this.elapsed * .011)
    }
    if (this.elapsed >= this.nextCrystal) {
      const candidates = this.tiles.filter(tile => tile.hole > this.elapsed + 3 && !blocks.has(tile.index) && !this.crystals.items.some(c => c.active && c.tile === tile.index))
      const tile = candidates[Math.floor(this.random() * candidates.length)]
      const crystal = tile ? this.crystals.take() : undefined
      if (crystal) Object.assign(crystal, { tile: tile.index, born: this.elapsed, shield: this.random() < .15 })
      this.nextCrystal = this.elapsed + 1.9
    }
    if (this.elapsed >= this.nextBall) {
      const ball = this.balls.take()
      if (ball) {
        const bx = this.random() < .5 ? left - 28 : left + cols * size + 28
        const by = top + this.random() * rows * size
        const angle = Math.atan2(this.y - by + (this.random() - .5) * 65, this.x - bx)
        const speed = 180 + this.elapsed * 1.43
        Object.assign(ball, { x: bx, y: by, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed })
      }
      this.nextBall = this.elapsed + Math.max(.56, 3.5 - this.elapsed * .032)
    }
    const playerTile = this.tileAt(this.x, this.y)
    if (playerTile.hole <= this.elapsed && this.elapsed < playerTile.hole + 4.3 && this.shieldUntil <= this.elapsed && this.hit()) {
      const stable = this.tiles.filter(t => safe.has(t.index)).sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y))[0]
      this.burst(this.x, this.y, 0xa0eaff)
      this.x = stable.x + size / 2
      this.y = stable.y + size / 2
      this.vx = 0
      this.vy = 0
    }
    for (const b of this.balls.items) {
      if (!b.active) continue
      b.x += b.vx * dt
      b.y += b.vy * dt
      if (b.x < 25 || b.x > W - 25 || b.y < 65 || b.y > H - 11) b.active = false
      else if (Math.hypot(this.x - b.x, this.y - b.y) < 25) {
        if (this.shieldUntil <= this.elapsed) this.hit()
        this.burst(b.x, b.y, 0xe1f7ff)
        b.active = false
      }
    }
    for (const c of this.crystals.items) {
      if (!c.active) continue
      const tile = this.tiles[c.tile]
      if (this.elapsed - c.born > 13 || tile.hole <= this.elapsed) { c.active = false; continue }
      if (Math.hypot(this.x - tile.x - size / 2, this.y - tile.y - size / 2) < 30) {
        c.active = false
        if (c.shield) this.shieldUntil = this.elapsed + 7
        else this.crystalCount++
        this.collect(c.shield ? 220 : 255 + 18 * Math.min(this.combo, 5), this.x, this.y, 0xa4f4fe, c.shield)
      }
    }
  }

  protected paint() {
    const g = this.gfx.clear()
    const front = this.fg.clear()
    g.fillStyle(0x031639, .25).fillRect(0, 0, W, H)
    g.fillStyle(0x1d3559, .74).fillRoundedRect(left - 23, top - 13, cols * size + 46, rows * size + 45, 39)
    g.fillStyle(0x8eafd4).fillRoundedRect(left - 20, top - 14, cols * size + 40, rows * size + 42, 37)
    g.fillStyle(0xe5f5ff).fillRoundedRect(left - 18, top - 18, cols * size + 36, rows * size + 36, 36)
    g.fillStyle(0x386ca0).fillRoundedRect(left - 9, top - 9, cols * size + 18, rows * size + 18, 28)
    for (const t of this.tiles) {
      const { x, y, hole, index } = t
      const cracked = t.crack <= this.elapsed && this.elapsed < hole
      const broken = hole <= this.elapsed && this.elapsed < hole + 4.3
      g.fillStyle(broken ? 0x1e3c63 : cracked ? 0x6d75b1 : safe.has(index) ? 0x83dbc5 : index % 3 === 0 ? 0x8dc8f2 : 0x72abd9).fillRoundedRect(x + 1, y + 1, size - 2, size - 2, 8)
      g.lineStyle(1, 0xd3f6ff, .57).strokeRoundedRect(x + 1, y + 1, size - 2, size - 2, 8)
      if (cracked || broken) {
        g.lineStyle(cracked ? 3 : 2, cracked ? 0xffcf8d : 0x6ca8d6, cracked && !this.reduced ? .64 + Math.sin(this.elapsed * 20) * .29 : .77)
          .beginPath().moveTo(x + 7, y + 13).lineTo(x + 29, y + 26).lineTo(x + 24, y + 43).lineTo(x + 51, y + 55).strokePath()
        g.lineBetween(x + 28, y + 26, x + 49, y + 9)
      } else {
        g.fillStyle(0xc3e9ff, .15).fillTriangle(x + 2, y + 8, x + size - 5, y + 5, x + 9, y + size - 6)
        g.lineStyle(2, 0xf4fdff, .34).lineBetween(x + 7, y + 40, x + 43, y + 7)
      }
      if (blocks.has(index)) {
        g.fillStyle(0x284f83, .33).fillEllipse(x + 33, y + 46, 46, 14)
        g.fillStyle(0xbcd7ec).fillRoundedRect(x + 13, y + 15, 37, 32, 8)
        g.fillStyle(0xeaf9ff).fillRoundedRect(x + 10, y + 12, 43, 20, 9)
      }
    }
    fir(g, 45, 148, 79)
    fir(g, W - 42, 142, 99)
    fir(g, W - 35, H - 13, 97)
    for (const c of this.crystals.items) {
      if (!c.active) continue
      const t = this.tiles[c.tile]
      const x = t.x + size / 2
      const y = t.y + size / 2 + (this.reduced ? 0 : Math.sin(this.elapsed * 5 + c.tile) * 4)
      if (c.shield) star(g, x, y, 18, 0xffde7c)
      else {
        g.fillStyle(0xe3fbff, .35).fillCircle(x, y, 22)
        g.fillStyle(0x297cb8).fillTriangle(x - 13, y, x, y - 22, x + 13, y).fillTriangle(x - 13, y, x, y + 18, x + 13, y)
        g.fillStyle(0xc3fbff).fillTriangle(x - 9, y - 1, x, y - 20, x + 8, y - 1).fillTriangle(x - 4, y + 2, x, y + 15, x + 10, y + 2)
      }
    }
    for (const b of this.balls.items) {
      if (!b.active) continue
      g.fillStyle(0x376590, .6).fillEllipse(b.x + 3, b.y + 10, 39, 13)
      g.fillStyle(0xaec9e4).fillCircle(b.x, b.y, 18)
      g.fillStyle(0xf3fcff).fillCircle(b.x - 2, b.y - 3, 15)
    }
    if (this.shieldUntil > this.elapsed) g.lineStyle(4, 0xffdc78, .84).strokeCircle(this.x, this.y - 31, 41)
    g.fillStyle(0x31597f, .41).fillEllipse(this.x + 2, this.y, 48, 12)
    this.ema(this.x, this.y, 96, Math.hypot(this.vx, this.vy) > 31 ? 'Running' : 'Idle', Math.abs(this.vx) > 12 ? this.vx : 0)
    if (this.joy) {
      const { x, y, dx, dy } = this.joy
      front.fillStyle(0x173754, .54).fillCircle(x, y, 55)
      front.lineStyle(3, 0xdbf8ff, .78).strokeCircle(x, y, 55)
      front.fillStyle(0xaee9ff, .82).fillCircle(x + dx * 37, y + dy * 37, 21)
    }
  }
}

export default function Game(props: GameProps) {
  return <PhaserCartridge Scene={Frozen} duration={90} props={props} label="Lago di Frozen Escape e joystick virtuale" />
}
