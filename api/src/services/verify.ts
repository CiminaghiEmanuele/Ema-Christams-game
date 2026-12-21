import { replayMemory } from '../../../src/games/christmas-memory/rules'
import { replayOutage } from '../../../src/games/azure-outage/rules'
import type { Difficulty, Replay } from '../../../src/types/arcade'

export type RankedGame = 'christmas-memory' | 'azure-outage'
export const isRanked = (value: unknown): value is RankedGame => value === 'christmas-memory' || value === 'azure-outage'
export const isDifficulty = (value: unknown): value is Difficulty => value === 6 || value === 8 || value === 9

export function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function readReplay(value: unknown): Replay | null {
  if (!object(value) || !Number.isInteger(value.durationMs) || typeof value.durationMs !== 'number' ||
    !Array.isArray(value.moves)) return null
  if (value.kind === 'memory' && value.moves.length <= 500) {
    const moves = []
    for (const event of value.moves) {
      if (!object(event) || typeof event.a !== 'number' || typeof event.b !== 'number' || typeof event.ms !== 'number' ||
        ![event.a, event.b, event.ms].every(Number.isInteger)) return null
      moves.push({ a: event.a, b: event.b, ms: event.ms })
    }
    return { kind: 'memory', durationMs: value.durationMs, moves }
  }
  if (value.kind === 'outage' && value.moves.length <= 16) {
    const moves = []
    for (const event of value.moves) {
      if (!object(event) || typeof event.choice !== 'number' || typeof event.ms !== 'number' ||
        ![event.choice, event.ms].every(Number.isInteger)) return null
      moves.push({ choice: event.choice, ms: event.ms })
    }
    return { kind: 'outage', durationMs: value.durationMs, moves }
  }
  return null
}

export function verifyReplay(game: RankedGame, seed: number, difficulty: Difficulty, replay: Replay) {
  if (game === 'christmas-memory' && replay.kind === 'memory') return replayMemory(seed, difficulty, replay.moves, replay.durationMs)
  if (game === 'azure-outage' && replay.kind === 'outage') return replayOutage(seed, replay.moves, replay.durationMs)
  return null
}
