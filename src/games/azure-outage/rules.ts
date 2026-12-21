import { clamp, normalizeScore, seededRandom, shuffle } from '../../engine/rules'
import type { GameResult, OutageMove } from '../../types/arcade'
import { incidents } from './incidents'
import type { Incident } from './incidents'

export const outageLimit = 180_000
export const decisionDelay = 1050
export const resourceNames = ['Disponibilità', 'Budget Azure', 'Sicurezza', 'Consegna regali'] as const
type Resources = [number, number, number, number]
export interface Encounter { incident: Incident; order: number[] }
export interface OutageState {
  resources: Resources; score: number; solved: number; uptimeIntact: boolean; friday: boolean;
  moves: OutageMove[]; budgetWarning: boolean; last: { quality: number; delta: Resources } | null
}

export function outageDeck(seed: number): Encounter[] {
  const random = seededRandom(seed)
  return ([1, 2, 3] as const).flatMap((level) =>
    shuffle(incidents.filter(incident => incident.level === level), random).slice(0, level === 3 ? 6 : 5))
    .map(incident => ({ incident, order: shuffle([0, 1, 2], random) }))
}

export const emptyOutage = (): OutageState => ({
  resources: [100, 100, 100, 100], score: 0, solved: 0, uptimeIntact: true, friday: false, moves: [], budgetWarning: false, last: null,
})
export const failedOutage = (state: OutageState) => state.resources[0] <= 0 || state.resources[2] <= 0 || state.resources[3] <= 0

const effects: Record<Incident['impact'], [Resources, Resources, Resources]> = {
  route: [[6, -1, 2, 5], [-9, -6, 0, -9], [-14, -10, -27, -13]],
  recover: [[8, -3, 0, 7], [-7, -7, -2, -10], [-25, -9, -9, -19]],
  scale: [[5, -6, 0, 8], [-8, -3, 0, -13], [-20, -8, -3, -24]],
  secure: [[2, -1, 9, 4], [-4, -4, -11, -7], [-10, -12, -32, -15]],
  money: [[2, 14, 2, 2], [0, -8, 0, -3], [-21, -25, -8, -20]],
}

export function outageTurn(deck: Encounter[], state: OutageState, move: OutageMove): OutageState | null {
  const encounter = deck[state.moves.length]
  if (!encounter || failedOutage(state) || !Number.isInteger(move.choice) || move.choice < 0 || move.choice > 2 ||
    !Number.isInteger(move.ms) || move.ms < 350 || move.ms >= outageLimit ||
    move.ms < (state.moves.at(-1)?.ms ?? -decisionDelay) + decisionDelay) return null
  const quality = encounter.order[move.choice]
  const level = encounter.incident.level
  const delta = effects[encounter.incident.impact][quality].map(value => quality !== 0 && value < 0 ? value - level * 2 : value) as Resources
  const resources = state.resources.map((value, index) => clamp(value + delta[index], 0, 100)) as Resources
  const budgetWarning = resources[1] === 0
  if (budgetWarning) {
    resources[0] = Math.max(0, resources[0] - 4)
    resources[3] = Math.max(0, resources[3] - 8)
  }
  return {
    resources, score: state.score + (quality === 0 ? 410 + level * 46 : quality === 1 ? 135 : 0) - (budgetWarning ? 155 : 0),
    solved: state.solved + Number(quality === 0),
    uptimeIntact: state.uptimeIntact && resources[0] === 100,
    friday: state.friday || (encounter.incident.id === 'friday-deploy' && quality === 2),
    moves: [...state.moves, move], budgetWarning,
    last: { quality, delta: resources.map((v, i) => v - state.resources[i]) as Resources },
  }
}

export function outageResult(deck: Encounter[], state: OutageState, ms: number): GameResult {
  const won = !failedOutage(state) && state.moves.length === deck.length
  const resilience = (state.resources[0] + state.resources[2] + state.resources[3]) * 2 + state.resources[1]
  return {
    won, score: normalizeScore(state.score + (won ? 150 + resilience + (outageLimit - ms) / 650 : 0)),
    metrics: { incidents: state.solved, uptimeIntact: state.uptimeIntact, budget: state.resources[1], friday: state.friday, seconds: Math.floor(ms / 1000) },
    replay: { kind: 'outage', moves: state.moves, durationMs: ms },
  }
}

export function replayOutage(seed: number, moves: OutageMove[], ms: number): GameResult | null {
  const deck = outageDeck(seed)
  if (!Number.isInteger(ms) || ms < 0 || ms > outageLimit || moves.length > deck.length) return null
  let state = emptyOutage()
  for (const event of moves) {
    if (event.ms > ms) return null
    const next = outageTurn(deck, state, event)
    if (!next) return null
    state = next
  }
  const terminal = failedOutage(state) || state.moves.length === deck.length
  if (terminal ? moves.at(-1)?.ms !== ms : ms !== outageLimit) return null
  return outageResult(deck, state, ms)
}
