import { games, rankTitle, scoreText } from '../config/arcade'
import type { GameId, GameResult } from '../types/arcade'

export function challengeUrl(game?: GameId) {
  const url = new URL(window.location.pathname, window.location.origin)
  if (game) url.searchParams.set('gioco', game)
  return url.href
}

export async function copyLink(url: string) {
  if (!navigator.clipboard) throw new Error('Appunti non disponibili.')
  await navigator.clipboard.writeText(url)
}

export async function share(text: string, url: string, file?: File) {
  if (navigator.share) {
    const files = file && navigator.canShare?.({ files: [file] }) ? { files: [file] } : {}
    await navigator.share({ title: "Ema's Christmas Arcade", text, url, ...files })
    return 'shared'
  }
  await copyLink(`${text}\n${url}`)
  return 'copied'
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Immagine della cartolina non disponibile.'))
    image.src = url
  })
}

export async function postcard(game: GameId, result: GameResult, nickname: string, story: boolean, position?: number) {
  const { default: QR } = await import('qrcode')
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = story ? 1920 : 1080
  const c = canvas.getContext('2d')
  if (!c) throw new Error('Canvas non disponibile.')
  const offset = story ? 185 : 0
  await document.fonts.ready
  const [background, face] = await Promise.all([
    loadImage('/assets/environment/villaggio.svg'),
    loadImage(`/assets/characters/ema/volti/${result.won ? 'vittoria' : 'tristezza'}.png`),
  ])
  const { modules } = QR.create(challengeUrl(game), { errorCorrectionLevel: 'M' })
  const accent = result.won ? '#ffd98d' : '#c4eaff'
  const border = result.won ? '#a66953' : '#647fad'
  const backdrop = c.createLinearGradient(0, 0, 0, canvas.height)
  backdrop.addColorStop(0, '#22223f')
  backdrop.addColorStop(.45, result.won ? '#65405b' : '#31486c')
  backdrop.addColorStop(1, '#0d1730')
  c.fillStyle = backdrop
  c.fillRect(0, 0, 1080, canvas.height)
  const sceneY = story ? 315 : 62
  c.globalAlpha = .6
  c.drawImage(background, -570, sceneY, 2220, 1000)
  c.globalAlpha = 1
  const shade = c.createLinearGradient(0, 0, 0, canvas.height)
  shade.addColorStop(0, '#12172cd9')
  if (story) shade.addColorStop(sceneY / canvas.height, '#191c34f7')
  shade.addColorStop(.31, '#17193210')
  shade.addColorStop(.62, '#141a3899')
  if (story) shade.addColorStop((sceneY + 1000) / canvas.height, '#121a35f7')
  shade.addColorStop(.88, '#10192ff5')
  c.fillStyle = shade
  c.fillRect(0, 0, 1080, canvas.height)
  const rounded = (x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient, stroke?: string) => {
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fillStyle = fill
    c.fill()
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = 3; c.stroke() }
  }
  for (let i = 0; i < 94; i++) {
    const x = 38 + i * 137.9 % 1000
    const y = 44 + i * 87.3 % (canvas.height - 90)
    c.fillStyle = i % 4 ? '#ebf6ffa6' : '#ffdda5c9'
    c.beginPath()
    c.arc(x, y, i % 7 ? 1.5 + i % 4 * .7 : 4.5, 0, Math.PI * 2)
    c.fill()
  }
  for (const inset of [29, 40]) {
    c.beginPath()
    c.roundRect(inset, inset, 1080 - inset * 2, canvas.height - inset * 2, 34)
    c.strokeStyle = inset === 29 ? accent : border
    c.lineWidth = inset === 29 ? 3 : 1
    c.stroke()
  }
  const text = (value: string, x: number, y: number, size: number, color: string, display = false, max = 900) => {
    c.fillStyle = color
    c.font = `700 ${size}px "${display ? 'Fredoka Variable' : 'Nunito Variable'}", sans-serif`
    c.textAlign = 'center'
    c.fillText(value, x, y + offset, max)
  }
  text('✦   EMA’S   ✦', 540, 100, 40, accent, true)
  for (const [dy, color] of [[13, '#4d2446'], [8, '#7e3052'], [4, '#be4860'], [0, '#f16a72']] as const) {
    text('CHRISTMAS', 540, 184 + dy, 94, color, true)
  }
  c.save()
  c.beginPath()
  c.rect(195, 106 + offset, 690, 36)
  c.clip()
  text('CHRISTMAS', 540, 184, 94, '#fff8eb', true)
  c.restore()
  text('ARCADE', 540, 247, 62, '#172948', true)
  text('ARCADE', 540, 240, 62, '#bceaff', true)

  const ticketY = story ? 1016 : 602
  const centre = story ? 714 : 420
  const radius = story ? 219 : 151
  const halo = c.createRadialGradient(540, centre, 23, 540, centre, radius + 70)
  halo.addColorStop(0, accent)
  halo.addColorStop(1, '#705ca400')
  c.fillStyle = halo
  c.fillRect(540 - radius - 70, centre - radius - 70, (radius + 70) * 2, (radius + 70) * 2)
  c.beginPath()
  c.arc(540, centre, radius, 0, Math.PI * 2)
  c.fillStyle = '#293554d9'
  c.fill()
  c.lineWidth = 4
  c.strokeStyle = accent
  c.stroke()
  const avatarSize = radius * 1.87
  c.drawImage(face, 540 - avatarSize / 2, centre - avatarSize / 2, avatarSize, avatarSize)
  for (const [side, signY] of [[-1, centre + 18], [1, centre + 49]]) {
    const x = 540 + side * (radius + 37)
    c.fillStyle = accent
    c.beginPath()
    c.moveTo(x, signY - 19)
    c.lineTo(x + 6, signY - 6)
    c.lineTo(x + 19, signY)
    c.lineTo(x + 6, signY + 6)
    c.lineTo(x, signY + 19)
    c.lineTo(x - 6, signY + 6)
    c.lineTo(x - 19, signY)
    c.lineTo(x - 6, signY - 6)
    c.closePath()
    c.fill()
  }
  const ticketHeight = story ? 581 : 426
  const ticket = c.createLinearGradient(0, ticketY, 0, ticketY + ticketHeight)
  ticket.addColorStop(0, '#373452')
  ticket.addColorStop(1, '#17223d')
  rounded(74, ticketY + 8, 932, ticketHeight, 35, '#100e23')
  rounded(74, ticketY, 932, ticketHeight, 35, ticket, border)
  const at = (y: number) => ticketY + y - offset
  text(result.won ? '✦   MISSIONE COMPIUTA   ✦' : '✦   MISSIONE CONCLUSA   ✦', 540, at(48), 24, accent, false, 820)
  text(nickname, 540, at(102), 49, '#fff5e3', true, 820)
  text(`${scoreText.format(result.score)} punti`, 540, at(story ? 216 : 192), story ? 112 : 84, accent, true, 820)
  text(games[game].title, 540, at(story ? 277 : 244), 42, '#fff5e3', true, 820)
  const subtitle = game === 'azure-outage' ? `${rankTitle(result.score)} · titolo ludico` : result.won ? 'Sfida completata!' : 'Sfida del Polo Nord'
  const lineY = story ? 380 : 291
  text(subtitle, 540, at(story ? 324 : 278), 25, '#d9e9fb', false, 810)
  if (position) text(`Posizione pubblica: ${position}`, 540, at(story ? 360 : 313), 24, accent, false, 810)
  const footerY = ticketY + lineY + (position && !story ? 33 : 0)
  c.setLineDash([5, 9])
  c.beginPath()
  c.moveTo(111, footerY)
  c.lineTo(965, footerY)
  c.strokeStyle = border
  c.lineWidth = 2
  c.stroke()
  c.setLineDash([])
  const quiet = 4
  const codeSize = modules.size + quiet * 2
  const pixel = Math.max(1, Math.floor((story ? 155 : 90) / codeSize))
  const qrSize = codeSize * pixel
  const qrX = 880 - Math.floor(qrSize / 2)
  const qrY = ticketY + (story ? 405 : 332)
  c.fillStyle = '#fff'
  c.fillRect(qrX, qrY, qrSize, qrSize)
  c.fillStyle = '#11182b'
  for (let y = 0; y < modules.size; y++) for (let x = 0; x < modules.size; x++) {
    if (modules.get(y, x)) c.fillRect(qrX + (x + quiet) * pixel, qrY + (y + quiet) * pixel, pixel, pixel)
  }
  text('RIESCI A BATTERMI?', 458, at(story ? 464 : 367), story ? 40 : 32, accent, true, 610)
  if (story) text('Inquadra il codice e prova il gioco', 458, at(509), 23, '#d9e9fb', false, 610)
  if (story) text('POSTA  •  POLO NORD', 540, 1628, 29, accent, false)
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('PNG non disponibile.')), 'image/png'))
  return new File([blob], `ema-${game}-${story ? 'storia' : 'quadrato'}.png`, { type: 'image/png' })
}
