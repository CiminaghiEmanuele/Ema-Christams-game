import type { GameId } from '../types/arcade'

export const githubUrl = 'https://github.com/CiminaghiEmanuele'
export const socialLinks: ReadonlyArray<{ label: string; url: string }> = []
export const scoreText = new Intl.NumberFormat('it-IT')

export const games = {
  'christmas-run': {
    title: 'EMA Christmas Run', landmark: 'Pista innevata', tagline: 'Corri, salta, salva i regali.',
    description: 'Scatta tra i pini, salta i tronchi e scivola sotto il ghiaccio. Quanti regali riesci a portare a casa?',
    controls: 'Spazio o ↑ per saltare, ↓ per scivolare. Su touch, tocca o trascina verso il basso.',
    duration: 120, hue: '#ffad78', x: 12, y: 62,
  },
  'snowball-battle': {
    title: 'Snowball Battle', landmark: 'Fortezza di neve', tagline: 'Mira agli elfi, risparmia gli amici.',
    description: 'Stanali dai nascondigli, affina la mira e affronta il gigantesco pupazzo di neve.',
    controls: 'Tieni premuto e rilascia per lanciare. Da tastiera, frecce per mirare e Spazio per lanciare.',
    duration: 90, hue: '#a8e4ff', x: 28, y: 46,
  },
  'frozen-escape': {
    title: 'Frozen Escape', landmark: 'Lago ghiacciato', tagline: 'Il ghiaccio non perdona.',
    description: 'Scivola sul lago, raccogli cristalli e cerca rifugio prima che il ghiaccio ceda.',
    controls: 'Frecce o WASD per muoverti. Su touch, trascina il joystick.',
    duration: 90, hue: '#76d7ff', x: 30, y: 83,
  },
  'save-christmas': {
    title: 'Save Christmas', landmark: 'Fabbrica dei regali', tagline: 'La slitta ha perso il carico!',
    description: 'Prendi i pacchi al volo, cerca i bonus a tempo e schiva carbone e bombe di neve.',
    controls: 'Usa ← e →, A e D o trascina il dito sul campo di gioco.',
    duration: 60, hue: '#ff9eb0', x: 72, y: 47,
  },
  'azure-outage': {
    title: 'Azure Christmas Outage', landmark: 'Centro di controllo', tagline: 'Tre minuti a Natale. Tutto è in panne.',
    description: 'Sei l’unico Cloud Architect in turno. Risolvi gli incidenti prima che la slitta resti a terra.',
    controls: 'Scegli con il mouse, il tocco oppure i tasti 1, 2 e 3. Leggi le conseguenze prima di proseguire.',
    duration: 180, hue: '#ffd166', x: 86, y: 69,
  },
  'christmas-memory': {
    title: 'Christmas Memory', landmark: 'Chalet magico', tagline: 'Nove facce, un solo Ema.',
    description: 'Ritrova tutte le espressioni di Ema con meno mosse possibili, in tre livelli di difficoltà.',
    controls: 'Tocca le carte oppure usa Tab e Invio per scoprire le coppie.',
    duration: 0, hue: '#e3b2ff', x: 69, y: 84,
  },
} satisfies Record<GameId, { title: string; landmark: string; tagline: string; description: string; controls: string; duration: number; hue: string; x: number; y: number }>

export function rankTitle(score: number) {
  if (score >= 7500) return 'Microsoft Christmas MVP'
  if (score >= 6000) return 'Principal Christmas Architect'
  if (score >= 4000) return 'Santa Solution Architect'
  if (score >= 2500) return 'Cloud Engineer'
  if (score >= 1000) return 'Junior Elf Administrator'
  return 'Stagista del Polo Nord'
}
