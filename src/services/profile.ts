import { normalizeScore } from '../engine/rules'
import { gameIds } from '../types/arcade'
import type { GameId, GameResult, Metrics } from '../types/arcade'

export interface PersonalRecord { score: number; date: string; plays: number }
export interface Profile {
  id: string
  nickname: string
  records: Partial<Record<GameId, PersonalRecord>>
  unlocked: string[]
  totals: { plays: number; wins: number; gifts: number; incidents: number }
}

const profileKey = 'ema-arcade-profile-v1'
const blocked = /^(admin|administrator|moderator|microsoft|babbonatale)$|cazz|vaff|stronz|puttan|merd|bastard|fuck|shit|nigg|nazist/i

export function validateNickname(input: string) {
  const value = input.normalize('NFKC').trim().replace(/ {2,}/g, ' ')
  if (!/^[\p{L}\p{N}][\p{L}\p{N} _'-]{1,18}[\p{L}\p{N}]$/u.test(value)) {
    return { error: 'Usa da 3 a 20 caratteri: lettere, numeri, spazi, trattini o apostrofi.' } as const
  }
  const folded = value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[013457]/g, digit => ({ '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't' })[digit] ?? digit)
    .replace(/[^a-z]/g, '')
  if (blocked.test(folded)) return { error: 'Questo soprannome non è disponibile. Scegline un altro.' } as const
  return { value } as const
}

export function newProfile(id: string, nickname: string): Profile {
  return { id, nickname, records: {}, unlocked: [], totals: { plays: 0, wins: 0, gifts: 0, incidents: 0 } }
}

export function readProfile(storage: Pick<Storage, 'getItem'>): Profile | null {
  const raw = storage.getItem(profileKey)
  if (!raw) return null
  const data: Profile = JSON.parse(raw)
  if (!data?.id || typeof data.nickname !== 'string' || !data.records || !Array.isArray(data.unlocked) || !data.totals) {
    throw new Error('Profilo locale non valido.')
  }
  return data
}

export function writeProfile(storage: Pick<Storage, 'setItem'>, profile: Profile) {
  storage.setItem(profileKey, JSON.stringify(profile))
}

export function totalScore(profile: Profile) {
  return gameIds.reduce((sum, id) => sum + (profile.records[id]?.score ?? 0), 0)
}

export function stars(profile: Profile) {
  return gameIds.reduce((sum, id) => {
    const points = profile.records[id]?.score ?? 0
    return sum + (points >= 8500 ? 3 : points >= 5000 ? 2 : points > 0 ? 1 : 0)
  }, 0)
}

interface UnlockContext { profile: Profile; game: GameId; won: boolean; score: number; metrics: Metrics }
type Condition = (context: UnlockContext) => boolean
const forGame = (id: GameId, condition: Condition): Condition => context => context.game === id && condition(context)

const achievements: readonly { id: string; name: string; description: string; color: string; test: Condition }[] = [
  { id: 'first', name: 'Primo Natale', description: 'Termina la tua prima partita.', color: '#ffca6f', test: ({ profile }) => profile.totals.plays >= 1 },
  { id: 'gifts', name: 'Regalo Express', description: 'Raccogli 50 regali in totale.', color: '#ff849c', test: ({ profile }) => profile.totals.gifts >= 50 },
  { id: 'hero', name: 'Cloud Hero', description: 'Risolvi 10 incidenti Azure.', color: '#63d8fe', test: ({ profile }) => profile.totals.incidents >= 10 },
  { id: 'uptime', name: 'Zero Downtime', description: 'Vinci Outage senza perdere disponibilità.', color: '#82ebbc', test: forGame('azure-outage', ({ won, metrics }) => won && metrics.uptimeIntact === true) },
  { id: 'finops', name: 'FinOps Master', description: 'Vinci Outage con almeno 90 di budget.', color: '#f7d578', test: forGame('azure-outage', ({ won, metrics }) => won && (metrics.budget ?? 0) >= 90) },
  { id: 'sniper', name: 'Cecchino del Natale', description: 'Colpisci 10 bersagli consecutivi.', color: '#b7e9fa', test: forGame('snowball-battle', ({ metrics }) => (metrics.combo ?? 0) >= 10) },
  { id: 'perfect', name: 'Memoria Fotografica', description: 'Completa Memory senza errori.', color: '#e3b2ff', test: forGame('christmas-memory', ({ won, metrics }) => won && metrics.mistakes === 0) },
  { id: 'mvp', name: 'MVP del Polo Nord', description: 'Supera 50.000 punti complessivi.', color: '#ffd166', test: ({ profile }) => totalScore(profile) > 50000 },
  { id: 'all', name: 'Buon Natale', description: 'Termina una partita in tutti i giochi.', color: '#ffc989', test: ({ profile }) => gameIds.every(id => Boolean(profile.records[id])) },
  { id: 'friday', name: 'Deploy di Venerdì', description: 'Scegli la risposta peggiore in un incidente di distribuzione.', color: '#fe8b8b', test: forGame('azure-outage', ({ metrics }) => metrics.friday === true) },
  { id: 'runner', name: 'Scia sulla Neve', description: 'Arriva al traguardo di Christmas Run.', color: '#81d9f4', test: forGame('christmas-run', ({ won }) => won) },
  { id: 'powers', name: 'Tasca Magica', description: 'Ottieni 3 bonus in una sola corsa.', color: '#c9a0ff', test: forGame('christmas-run', ({ metrics }) => (metrics.powers ?? 0) >= 3) },
  { id: 'boss', name: 'Gigante di Neve', description: 'Sconfiggi il boss di Snowball Battle.', color: '#99cffa', test: forGame('snowball-battle', ({ metrics }) => metrics.boss === true) },
  { id: 'twenty', name: 'Palle di Precisione', description: 'Colpisci 20 elfi nella stessa battaglia.', color: '#a5efd9', test: forGame('snowball-battle', ({ metrics }) => (metrics.hits ?? 0) >= 20) },
  { id: 'crystal', name: 'Cacciacristalli', description: 'Raccogli 10 cristalli in Frozen Escape.', color: '#7ddafa', test: forGame('frozen-escape', ({ metrics }) => (metrics.crystals ?? 0) >= 10) },
  { id: 'survive', name: 'Sangue Freddo', description: 'Sopravvivi fino alla fine di Frozen Escape.', color: '#8de5ff', test: forGame('frozen-escape', ({ won }) => won) },
  { id: 'catch', name: 'Mani di Velluto', description: 'Prendi 15 regali in una sola partita di Save Christmas.', color: '#fe9fab', test: forGame('save-christmas', ({ metrics }) => (metrics.gifts ?? 0) >= 15) },
  { id: 'combo', name: 'Catena di Luci', description: 'Fai una serie di 8 pacchi senza interruzione.', color: '#ffe28e', test: forGame('save-christmas', ({ metrics }) => (metrics.combo ?? 0) >= 8) },
  { id: 'nine', name: 'Il Chalet dei Nove', description: 'Completa Memory a 9 coppie.', color: '#d3a0ff', test: forGame('christmas-memory', ({ won, metrics }) => won && metrics.difficulty === 9) },
  { id: 'gold', name: 'Campana d’Oro', description: 'Ottieni almeno 9.000 punti in un gioco.', color: '#ffe6a5', test: ({ score }) => score >= 9000 },
  { id: 'ten', name: 'Una Partita Ancora', description: 'Termina 10 partite.', color: '#9ce6b6', test: ({ profile }) => profile.totals.plays >= 10 },
  { id: 'defense', name: 'Guardiano della Slitta', description: 'Vinci 6 partite.', color: '#ff9d87', test: ({ profile }) => profile.totals.wins >= 6 },
]

export const badges = achievements.map(({ id, name, description, color }) => ({ id, name, description, color }))

export function applyResult(profile: Profile, game: GameId, result: GameResult, date: string): Profile {
  const score = normalizeScore(result.score)
  const previous = profile.records[game]
  const record: PersonalRecord = !previous || score > previous.score
    ? { score, date, plays: (previous?.plays ?? 0) + 1 }
    : { ...previous, plays: previous.plays + 1 }
  const next: Profile = {
    ...profile,
    records: { ...profile.records, [game]: record },
    totals: {
      plays: profile.totals.plays + 1,
      wins: profile.totals.wins + Number(result.won),
      gifts: profile.totals.gifts + (result.metrics.gifts ?? 0),
      incidents: profile.totals.incidents + (result.metrics.incidents ?? 0),
    },
  }
  const context = { profile: next, game, won: result.won, score, metrics: result.metrics }
  next.unlocked = achievements.filter(achievement => profile.unlocked.includes(achievement.id) || achievement.test(context)).map(achievement => achievement.id)
  return next
}
