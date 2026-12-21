import { ArcadeScene, H, Pool, W } from '../../engine/ArcadeScene'
import { PhaserCartridge } from '../../engine/PhaserCartridge'
import { clamp } from '../../engine/rules'
import { fir, present, sleigh, star } from '../../engine/sprites'
import type { GameProps } from '../../types/arcade'

const gifts = ['rosso', 'verde', 'oro', 'stella', 'tempo', 'carbone', 'bomba'] as const
type Kind = typeof gifts[number]
type Drop = { active: boolean; kind: Kind; x: number; y: number; vy: number; vx: number; sway: number }
const floor = 451
const catchHeight = floor - 43
const colors = { rosso: 0xe9586d, verde: 0x46b38b, oro: 0xfec662, stella: 0xffd166, tempo: 0x96eaff, carbone: 0x383243, bomba: 0xabd3ed }
const points = { rosso: 100, verde: 150, oro: 500, stella: 1000, tempo: 0, carbone: -200, bomba: 0 }

class Catcher extends ArcadeScene {
  protected readonly actions = ['run', 'pickup'] as const
  private readonly drops = new Pool<Drop>(31, () => ({ active: false, kind: 'rosso', x: 0, y: 0, vx: 0, vy: 0, sway: 0 }))
  private x = W / 2
  private vx = 0
  private nextDrop = .15
  private target: number | null = null
  private giftCount = 0

  protected pointerDown(p: { x: number }) { this.target = p.x }
  protected pointerMove(p: { x: number }) { if (this.target !== null) this.target = p.x }
  protected pointerUp() { this.target = null }
  protected cancelPointer() { this.target = null }
  protected metrics() { return { gifts: this.giftCount } }
  protected timeVictory() { return this.giftCount > 0 }
  protected winBonus() { return 0 }
  protected status() { return 'Pacchi d’oro e stelle valgono di più' }

  private sleighX() { return W / 2 + Math.sin(this.elapsed * .49) * 320 }
  protected step(dt: number) {
    const axis = this.axis().x
    const speed = this.target === null ? axis * 550 : clamp((this.target - this.x) * 9, -610, 610)
    this.vx += (speed - this.vx) * Math.min(1, dt * 9)
    this.x = clamp(this.x + this.vx * dt, 41, W - 41)
    if (this.elapsed >= this.nextDrop) {
      const roll = this.random() * 100
      const kind = gifts[roll < 42 ? 0 : roll < 67 ? 1 : roll < 75 ? 2 : roll < 80 ? 3 : roll < 86 ? 4 : roll < 95 ? 5 : 6]
      const drop = this.drops.take()
      const from = this.sleighX()
      if (drop) Object.assign(drop, {
        kind, x: from + (this.random() - .5) * 102, y: 123,
        vx: (this.random() - .5) * (113 + this.elapsed), vy: 75 + this.random() * 49 + this.elapsed * 1.45,
        sway: this.random() * 7,
      })
      this.nextDrop = this.elapsed + Math.max(.23, .64 - this.elapsed * .0052) + this.random() * .49
    }
    for (const d of this.drops.items) {
      if (!d.active) continue
      const before = d.y
      d.vy += (84 + this.elapsed * .71) * dt
      d.y += d.vy * dt
      d.x += (d.vx + 32 * Math.sin(this.elapsed * 4.2 + d.sway)) * dt
      if (d.x < 18 || d.x > W - 18) {
        d.x = clamp(d.x, 18, W - 18)
        d.vx *= -.88
      }
      if (before <= catchHeight && d.y >= catchHeight && Math.abs(d.x - this.x) < 54) {
        d.active = false
        if (d.kind === 'bomba') { this.burst(d.x, d.y, 0xddf6ff, 26); this.hit() }
        else if (d.kind === 'carbone') { this.score = Math.max(0, this.score + points.carbone); this.combo = 0; this.options.react('hit'); this.burst(d.x, d.y, 0x956f87) }
        else if (d.kind === 'tempo') {
          this.deadline = Math.min(90, this.deadline + 5)
          this.collect(0, d.x, d.y, colors.tempo, true)
        } else {
          this.giftCount++
          this.collect(points[d.kind] + Math.max(0, Math.min(this.combo, 10) - 2) * 10, d.x, d.y, colors[d.kind], d.kind === 'oro' || d.kind === 'stella')
        }
      } else if (d.y > floor + 20) {
        d.active = false
        if (d.kind !== 'carbone' && d.kind !== 'bomba') this.combo = 0
        this.burst(d.x, floor + 5, d.kind === 'bomba' ? 0xe9f8ff : colors[d.kind], 8)
      }
    }
  }
  protected paint() {
    const g = this.gfx.clear()
    this.fg.clear()
    g.fillStyle(0x321b47, .22).fillRect(0, 0, W, H)
    for (let i = 0; i < 11; i++) fir(g, i * 106 + 39, floor - 61, 45 + i % 4 * 12, 0x546f97)
    for (let i = 0; i < 12; i++) {
      const x = i * 93
      const h = 76 + i % 4 * 16
      fir(g, x, floor - 19, h, i % 2 ? 0x305374 : 0x23647a)
      if (i % 2 && i % 3 !== 0) {
        g.fillStyle(0xffdb97, .28).fillCircle(x, floor - h - 18, 12)
        star(g, x, floor - h - 20, 5, 0xffd082)
        g.fillStyle(0xffce89, .85).fillCircle(x - 12, floor - 19 - h * .33, 3.4).fillCircle(x + 11, floor - 19 - h * .58, 2.6)
      }
    }
    g.fillStyle(0xd1e7f9).fillEllipse(W / 2, 493, W + 140, 112)
    g.fillStyle(0xf6fcff).fillEllipse(W / 2 - 45, 519, W + 183, 124)
    const sx = this.sleighX()
    const sy = 95 + Math.sin(this.elapsed * 1.8) * 10
    if (!this.reduced) {
      for (let i = 1; i < 17; i++) {
        const x = W / 2 + Math.sin((this.elapsed - i * .039) * .49) * 320
        g.fillStyle(i % 3 ? 0xffdf94 : 0xe5f7ff, .55 - i * .027).fillCircle(x - 59, sy + i % 4 * 5, 2 + i % 3)
      }
    }
    sleigh(g, sx, sy, 111)
    for (const d of this.drops.items) {
      if (!d.active) continue
      const { x, y, kind } = d
      if (kind === 'stella') star(g, x, y, 21)
      else if (kind === 'tempo') {
        g.fillStyle(0x386b9d).fillCircle(x, y, 20)
        g.fillStyle(0xbdf3ff).fillCircle(x, y, 16)
        g.lineStyle(3, 0x2e5179).lineBetween(x, y, x, y - 10).lineBetween(x, y, x + 8, y + 3)
      } else if (kind === 'carbone' || kind === 'bomba') {
        g.fillStyle(colors[kind]).fillRoundedRect(x - 16, y - 15, 32, 32, kind === 'bomba' ? 17 : 8)
        g.fillStyle(kind === 'bomba' ? 0xedfaff : 0x727184).fillCircle(x - 4, y - 5, 9)
        if (kind === 'bomba') {
          g.lineStyle(3, 0xd57879).lineBetween(x + 8, y - 10, x + 14, y - 25)
          star(g, x + 14, y - 26, 6, 0xffaa66)
        }
      } else present(g, x, y, colors[kind], 30, kind === 'oro' ? 0xfff0bb : 0xffd98b)
    }
    g.fillStyle(0x2c5783, .25).fillEllipse(this.x + 4, floor + 4, 115, 13)
    this.ema(this.x, floor, 146, Math.abs(this.vx) > 43 ? 'Running' : 'Idle', Math.abs(this.vx) > 24 ? this.vx : 0)
  }
}

export default function Game(props: GameProps) {
  return <PhaserCartridge Scene={Catcher} duration={60} props={props} label="Slitta e campo di Save Christmas" />
}
