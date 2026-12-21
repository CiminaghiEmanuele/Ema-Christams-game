export const gameIds = ['christmas-run', 'snowball-battle', 'frozen-escape', 'save-christmas', 'azure-outage', 'christmas-memory'] as const
export type GameId = typeof gameIds[number]
export type Difficulty = 6 | 8 | 9
export type Reaction = 'idle' | 'playing' | 'combo' | 'win' | 'bonus' | 'hit' | 'gameOver' | 'lowTime' | 'inactive'

export interface MemoryMove { a: number; b: number; ms: number }
export interface OutageMove { choice: number; ms: number }
export type Replay = { kind: 'memory'; moves: MemoryMove[]; durationMs: number } | { kind: 'outage'; moves: OutageMove[]; durationMs: number }

export interface Metrics {
  gifts?: number
  combo?: number
  hits?: number
  boss?: boolean
  crystals?: number
  hearts?: number
  powers?: number
  seconds?: number
  mistakes?: number
  difficulty?: Difficulty
  incidents?: number
  uptimeIntact?: boolean
  budget?: number
  friday?: boolean
}

export interface GameResult {
  score: number
  won: boolean
  metrics: Metrics
  replay?: Replay
}

export interface GameHud {
  score: number
  seconds: number
  duration: number
  lives?: number
  combo?: number
  detail?: string
}

export interface GameProps {
  seed: number
  difficulty: Difficulty
  paused: boolean
  updateHud: (hud: GameHud) => void
  react: (reaction: Reaction) => void
  finish: (result: GameResult) => void
}
