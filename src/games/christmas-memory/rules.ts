import { normalizeScore, seededRandom, shuffle } from '../../engine/rules'
import type { Difficulty, GameResult, MemoryMove } from '../../types/arcade'

export const memoryLimit = 300_000
export const memoryFaces = ['sorriso', 'concentrato', 'occhiolino', 'panico', 'rabbia', 'sonno', 'sorpresa', 'tristezza', 'vittoria'] as const
export const faceNames = ['Sorriso', 'Concentrazione', 'Occhiolino', 'Panico', 'Rabbia', 'Sonno', 'Sorpresa', 'Tristezza', 'Vittoria'] as const
export const memoryDeck = (seed: number, pairs: Difficulty) => {
  const random = seededRandom(seed)
  const faces = shuffle(memoryFaces.map((_, i) => i), random).slice(0, pairs)
  return shuffle([...faces, ...faces], random)
}
export type MemoryState = { matched: number[]; errors: number; combo: number; best: number; moves: MemoryMove[] }
export const emptyMemory = (): MemoryState => ({ matched: [], errors: 0, combo: 0, best: 0, moves: [] })
export const revealDelay = (match: boolean) => match ? 360 : 740

export function memoryTurn(deck: number[], state: MemoryState, move: MemoryMove): MemoryState | null {
  const { a, b, ms } = move
  if (![a, b, ms].every(Number.isInteger) || a < 0 || b < 0 || a >= deck.length || b >= deck.length || a === b ||
    state.matched.includes(a) || state.matched.includes(b) || ms < 120 || ms > memoryLimit || state.moves.length >= 500) return null
  const last = state.moves.at(-1)
  if (last && ms < last.ms + revealDelay(deck[last.a] === deck[last.b])) return null
  const match = deck[a] === deck[b]
  const combo = match ? state.combo + 1 : 0
  return {
    matched: match ? [...state.matched, a, b] : state.matched,
    errors: state.errors + Number(!match), combo, best: Math.max(state.best, combo),
    moves: [...state.moves, move],
  }
}

export function memoryScore(state: MemoryState, difficulty: Difficulty, ms: number) {
  const pairs = state.matched.length / 2
  const won = pairs === difficulty
  return normalizeScore(pairs * (difficulty === 9 ? 915 : difficulty === 8 ? 945 : 1110) + state.best * 105 +
    (won ? 1340 - ms / 82 : 0) - state.errors * 230)
}

export function memoryResult(state: MemoryState, difficulty: Difficulty, ms: number): GameResult {
  const won = state.matched.length === difficulty * 2
  return {
    score: memoryScore(state, difficulty, ms), won,
    metrics: { combo: state.best, mistakes: state.errors, difficulty, seconds: Math.floor(ms / 1000) },
    replay: { kind: 'memory', moves: state.moves, durationMs: ms },
  }
}

export function replayMemory(seed: number, difficulty: Difficulty, moves: MemoryMove[], ms: number): GameResult | null {
  const deck = memoryDeck(seed, difficulty)
  let state = emptyMemory()
  if (!Number.isInteger(ms) || ms < 0 || ms > memoryLimit || moves.length > 500) return null
  for (const event of moves) {
    if (event.ms > ms) return null
    const next = memoryTurn(deck, state, event)
    if (!next) return null
    state = next
  }
  if (state.matched.length === deck.length ? moves.at(-1)?.ms !== ms : ms !== memoryLimit) return null
  return memoryResult(state, difficulty, ms)
}
