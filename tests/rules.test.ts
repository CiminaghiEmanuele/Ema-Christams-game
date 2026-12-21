import { describe, expect, it } from 'vitest'
import { AvatarReactionController } from '../src/controllers/AvatarReactionController'
import { CharacterController } from '../src/controllers/CharacterController'
import { rankTitle } from '../src/config/arcade'
import { seededRandom } from '../src/engine/rules'
import { incidents } from '../src/games/azure-outage/incidents'
import { emptyOutage, failedOutage, outageDeck, outageTurn, replayOutage } from '../src/games/azure-outage/rules'
import { memoryDeck, replayMemory } from '../src/games/christmas-memory/rules'
import { GRAVITY, JUMP_SPEED, nextObstacleGap, runnerSpeed, RUN_MAX_SPEED, SLIDE_TIME } from '../src/games/christmas-run/rules'
import { applyResult, newProfile, stars, totalScore, validateNickname } from '../src/services/profile'
import { gameIds } from '../src/types/arcade'
import type { Difficulty, MemoryMove } from '../src/types/arcade'

describe('regole condivise', () => {
  it('conserva la data del record migliore, conta tutte le partite e limita ogni record', () => {
    const first = applyResult(newProfile('local', 'Ginepro'), 'save-christmas', { won: true, score: 12_000, metrics: { gifts: 50 } }, '2026-12-20')
    const next = applyResult(first, 'save-christmas', { won: false, score: -20, metrics: {} }, '2026-12-21')
    expect(next.records['save-christmas']).toEqual({ score: 10000, date: '2026-12-20', plays: 2 })
    expect(next.unlocked).toEqual(expect.arrayContaining(['first', 'gifts', 'gold']))
    const full = gameIds.reduce((p, game) => applyResult(p, game, { won: true, score: 10000, metrics: {} }, '2026-12-21'), next)
    expect(totalScore(full)).toBe(60000)
    expect(stars(full)).toBe(18)
    expect(full.unlocked).toEqual(expect.arrayContaining(['mvp', 'all']))
  })

  it('normalizza soprannomi e filtra contenuto inappropriato e markup', () => {
    expect(validateNickname('  Ema  Blu  ')).toEqual({ value: 'Ema Blu' })
    expect(validateNickname('c a z z 0')).toHaveProperty('error')
    expect(validateNickname('<svg>')).toHaveProperty('error')
    expect(validateNickname('Ab')).toHaveProperty('error')
  })
})

describe('motore del personaggio', () => {
  it('separa preparazione, volo e lancio mantenendo ancora e orientamento', () => {
    const ema = new CharacterController()
    ema.set('Jumping', 100, -1)
    expect(ema.frame(179)).toEqual({ file: 'piegamento', flip: true })
    expect(ema.frame(180)).toEqual({ file: 'salto', flip: true })
    ema.set('Falling', 200)
    expect(ema.frame(201).file).toBe('discesa')
    ema.set('Landing', 310)
    expect(ema.frame(311).file).toBe('atterraggio')
    ema.set('Throwing', 600, -1, true)
    expect(ema.frame(879).file).toBe('carica')
    expect(ema.frame(880).file).toBe('lancio')
    expect(ema.hand(500, 450, 448)).toEqual({ x: 318, y: 192 })
    ema.set('Victory', 1100, 0, true)
    ema.set('Running', 1700)
    expect(ema.frame(1750).file).toBe('vittoria')
  })

  it('passa da reazione temporanea a countdown e inattività', () => {
    const avatar = new AvatarReactionController(0)
    avatar.react('combo', 500)
    expect(avatar.current(100, 120, 1300)).toBe('combo')
    expect(avatar.current(8, 120, 2500)).toBe('lowTime')
    expect(avatar.current(30, 120, 19_000)).toBe('inactive')
    avatar.touch(19_000)
    expect(avatar.current(30, 120, 19_010)).toBe('playing')
  })

  it('riserva tempo per saltare oltre il pupazzo e scivolare alla velocità peggiore', () => {
    const rng = seededRandom(994)
    const timeInAir = 2 * JUMP_SPEED / GRAVITY
    const inside = 2 * Math.sqrt(JUMP_SPEED ** 2 - 2 * GRAVITY * 63) / GRAVITY
    for (let second = 0; second < 120; second++) {
      expect(inside).toBeGreaterThan(82 / runnerSpeed(second) + .1)
      expect(SLIDE_TIME).toBeGreaterThan(82 / runnerSpeed(second) + .1)
      expect(nextObstacleGap(rng()) / RUN_MAX_SPEED).toBeGreaterThan(.08 + timeInAir + .1 + .3)
    }
  })
})

function perfectMemory(seed: number, pairs: Difficulty): MemoryMove[] {
  const deck = memoryDeck(seed, pairs)
  return [...new Set(deck)].map((face, i) => ({ a: deck.indexOf(face), b: deck.lastIndexOf(face), ms: 850 * (i + 1) }))
}

describe('ripetizioni autorevoli', () => {
  it('ricalcola una partita Memory e rifiuta mosse ripetute, troppo rapide o non terminali', () => {
    const moves = perfectMemory(9, 8)
    expect(replayMemory(9, 8, moves, moves.at(-1)!.ms)).toMatchObject({ won: true, metrics: { mistakes: 0, difficulty: 8 } })
    expect(replayMemory(9, 8, [...moves.slice(0, -1), { ...moves[0], ms: 6800 }], 6800)).toBeNull()
    expect(replayMemory(9, 8, [{ ...moves[0], ms: 1 }], 1)).toBeNull()
    expect(replayMemory(9, 8, moves.slice(0, 2), 1700)).toBeNull()
  })

  it('mescola le risposte di oltre 40 incidenti ed esaurisce il turno senza fidarsi dei totali client', () => {
    expect(new Set(incidents.map(row => row.id)).size).toBeGreaterThanOrEqual(40)
    const seed = 935
    const deck = outageDeck(seed)
    expect(new Set(deck.map(({ order }) => order.join(','))).size).toBeGreaterThan(2)
    const moves = deck.map(({ order }, i) => ({ choice: order.indexOf(0), ms: 1600 * (i + 1) }))
    const result = replayOutage(seed, moves, moves.at(-1)!.ms)
    expect(result).toMatchObject({ won: true, metrics: { uptimeIntact: true, incidents: deck.length } })
    expect(rankTitle(result!.score)).toBe('Microsoft Christmas MVP')
    expect(replayOutage(seed, [{ choice: 3, ms: 350 }], 180_000)).toBeNull()
    expect(replayOutage(seed, [], 180_000)).toMatchObject({ won: false, score: 0 })
  })

  it('il budget zero penalizza senza costituire da solo una sconfitta', () => {
    const deck = outageDeck(23)
    const state = emptyOutage()
    state.resources[1] = 0
    const next = outageTurn(deck, state, { choice: deck[0].order.indexOf(2), ms: 1200 })!
    expect(next.budgetWarning).toBe(true)
    expect(next.resources[0]).toBeLessThan(100)
    expect(failedOutage(next)).toBe(false)
  })
})
