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
  const offset = story ? 370 : 0
  await document.fonts.ready
  const [background, face, qr] = await Promise.all([
    loadImage('/assets/environment/villaggio.svg'),
    loadImage(`/assets/characters/ema/volti/${result.won ? 'vittoria' : 'tristezza'}.png`),
    loadImage(await QR.toDataURL(challengeUrl(game), { width: 156, margin: 2, errorCorrectionLevel: 'M' })),
  ])
  const backgroundGradient = c.createLinearGradient(0, 0, 0, canvas.height)
  backgroundGradient.addColorStop(0, '#071a36')
  backgroundGradient.addColorStop(.66, '#20335c')
  backgroundGradient.addColorStop(1, '#3b2860')
  c.fillStyle = backgroundGradient
  c.fillRect(0, 0, 1080, canvas.height)
  c.globalAlpha = .33
  c.drawImage(background, -510, canvas.height - 820, 2100, 950)
  c.globalAlpha = 1
  c.strokeStyle = '#ffd166'
  c.lineWidth = 4
  c.beginPath()
  c.roundRect(34, 34, 1012, canvas.height - 68, 45)
  c.stroke()
  c.fillStyle = '#e0f8ff'
  for (let i = 0; i < 76; i++) {
    const x = 55 + i * 137.9 % 970
    const y = 54 + i * 73.7 % (canvas.height - 108)
    if (x > 205 && x < 875 && y > offset + 53 && y < offset + 955) continue
    c.beginPath()
    c.arc(x, y, 1.5 + i % 4, 0, Math.PI * 2)
    c.fill()
  }
  const text = (value: string, y: number, size: number, color: string, display = false) => {
    c.fillStyle = color
    c.font = `700 ${size}px "${display ? 'Fredoka Variable' : 'Nunito Variable'}", sans-serif`
    c.textAlign = 'center'
    c.fillText(value, 540, y + offset, 945)
  }
  text('EMA’S', 111, 48, '#ffd166', true)
  text('CHRISTMAS', 201, 95, '#f8fafc', true)
  text('ARCADE', 265, 68, '#ff8d9b', true)
  const halo = c.createRadialGradient(540, 450 + offset, 28, 540, 450 + offset, 187)
  halo.addColorStop(0, '#ffd166')
  halo.addColorStop(1, '#ffd16600')
  c.fillStyle = halo
  c.fillRect(352, 262 + offset, 376, 376)
  c.drawImage(face, 370, 282 + offset, 340, 340)
  text(nickname, 648, 43, '#f8fafc')
  text(`${scoreText.format(result.score)} punti`, 746, 82, '#ffd166', true)
  text(games[game].title, 807, 43, '#fff')
  text(game === 'azure-outage' ? `${rankTitle(result.score)} · titolo ludico` : result.won ? 'Sfida completata!' : 'Sfida del Polo Nord', 862, 30, '#d8f2ff')
  if (position) text(`Posizione pubblica: ${position}`, 909, 29, '#f8fafc')
  c.drawImage(qr, 822, offset + 890, 132, 132)
  text('RIESCI A BATTERMI?', 980, 28, '#ffe6a6', true)
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('PNG non disponibile.')), 'image/png'))
  return new File([blob], `ema-${game}-${story ? 'storia' : 'quadrato'}.png`, { type: 'image/png' })
}
