import type { GameObjects } from 'phaser'

export function present(g: GameObjects.Graphics, x: number, y: number, color: number, size = 30, ribbon = 0xffd47a) {
  g.fillStyle(0x192c4b, .27).fillEllipse(x + 2, y + size * .53, size * 1.15, size * .26)
  g.fillStyle(color).fillRoundedRect(x - size * .46, y - size * .34, size * .92, size * .83, size * .12)
  g.fillStyle(0x1a2445, .21).fillRoundedRect(x + size * .2, y - size * .35, size * .26, size * .84, size * .07)
  g.fillStyle(color).fillRoundedRect(x - size * .53, y - size * .49, size * 1.06, size * .32, size * .1)
  g.fillStyle(0xffffff, .32).fillRoundedRect(x - size * .44, y - size * .45, size * .82, size * .09, 3)
  g.fillStyle(ribbon).fillRect(x - size * .09, y - size * .48, size * .18, size * .95)
  g.lineStyle(size * .1, ribbon).strokeEllipse(x - size * .15, y - size * .52, size * .32, size * .23)
  g.strokeEllipse(x + size * .15, y - size * .54, size * .33, size * .24)
}

export function star(g: GameObjects.Graphics, x: number, y: number, r: number, color = 0xffd166) {
  g.fillStyle(0xffdb72, .16).fillCircle(x, y, r * 1.5)
  g.lineStyle(1.5, 0xfff0b1).fillStyle(color).beginPath()
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5 - Math.PI / 2
    const d = i % 2 ? r * .49 : r
    if (!i) g.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d)
    else g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d)
  }
  g.closePath().fillPath().strokePath()
}

export function fir(g: GameObjects.Graphics, x: number, y: number, size: number, color = 0x255976) {
  g.fillStyle(0x1a3457, .22).fillEllipse(x + size * .13, y, size * .8, size * .14)
  g.fillStyle(0x5e5c78).fillRoundedRect(x - size * .06, y - size * .16, size * .12, size * .16, 2)
  for (let i = 2; i >= 0; i--) {
    const half = size * (.23 + i * .06)
    const top = y - size * (1 - i * .25)
    const bottom = top + size * .48
    g.fillStyle(color).beginPath().moveTo(x, top)
      .lineTo(x - half * .64, bottom - size * .12).lineTo(x - half, bottom - size * .035)
      .lineTo(x - half * .48, bottom).lineTo(x, bottom - size * .025).lineTo(x + half * .56, bottom)
      .lineTo(x + half, bottom - size * .052).lineTo(x + half * .64, bottom - size * .13).closePath().fillPath()
    g.fillStyle(0x071a36, .26).fillTriangle(x, top, x + half, bottom - size * .052, x + half * .12, bottom - size * .027)
    g.fillStyle(0xb2cbe8, .84).fillTriangle(x, top, x - half * .84, bottom - size * .105, x + half * .78, bottom - size * .127)
    g.fillStyle(0xebf5ff, .85).fillTriangle(x, top, x - half * .72, bottom - size * .15, x + half * .18, bottom - size * .173)
  }
}

export function snowman(g: GameObjects.Graphics, x: number, bottom: number, size: number, boss = false) {
  const y = bottom - size * .36
  g.fillStyle(0x1a355b, .31).fillEllipse(x + size * .12, bottom, size * .9, size * .17)
  g.fillStyle(0xaecbe4).fillCircle(x, y, size * .36).fillCircle(x, y - size * .41, size * .25)
  g.fillStyle(0xf0faff).fillCircle(x - size * .025, y - size * .035, size * .32).fillCircle(x - size * .02, y - size * .44, size * .22)
  g.fillStyle(boss ? 0x9d379b : 0xe75672).fillRoundedRect(x - size * .24, y - size * .28, size * .49, size * .09, 4)
  g.fillTriangle(x + size * .1, y - size * .22, x + size * .24, y - size * .32, x + size * .23, y - size * .05)
  g.fillStyle(0x253350).fillCircle(x - size * .083, y - size * .47, size * .025).fillCircle(x + size * .085, y - size * .47, size * .025)
  g.fillRoundedRect(x - size * .26, y - size * .66, size * .52, size * .08, 3)
  g.fillRoundedRect(x - size * .16, y - size * .83, size * .32, size * .19, 3)
  g.fillStyle(0xffa266).fillTriangle(x - size * .027, y - size * .42, x - size * .027, y - size * .352, x + size * .15, y - size * .39)
}

export function sleigh(g: GameObjects.Graphics, x: number, y: number, width: number) {
  const w = width / 100
  g.lineStyle(4 * w, 0xffcc64).beginPath().moveTo(x - 48 * w, y + 18 * w).lineTo(x + 37 * w, y + 18 * w)
    .lineTo(x + 49 * w, y + 14 * w).lineTo(x + 56 * w, y + 8 * w).lineTo(x + 55 * w, y + 2 * w).lineTo(x + 49 * w, y).strokePath()
  g.fillStyle(0x7c254e).fillRoundedRect(x - 45 * w, y - 11 * w, 88 * w, 24 * w, 9 * w)
  g.fillStyle(0xe44b67).fillRoundedRect(x - 42 * w, y - 13 * w, 82 * w, 20 * w, 8 * w)
  g.fillStyle(0xffd166).fillRoundedRect(x - 37 * w, y + 4 * w, 75 * w, 3 * w, 1)
  present(g, x - 15 * w, y - 21 * w, 0x6db793, 20 * w)
  present(g, x + 12 * w, y - 17 * w, 0xb98ce5, 16 * w)
}
