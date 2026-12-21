import type { Difficulty, GameId, Replay } from '../types/arcade'
import type { Profile } from './profile'

export interface CloudPlayer { id: string; token: string }
export interface CloudRound { id: string; seed: number }
export interface BoardEntry { rank: number; id: string; nickname: string; score: number; date: string }
export interface Board { rows: BoardEntry[]; mine?: BoardEntry }
export type BoardGame = GameId | 'total'

const base = (import.meta.env.VITE_API_URL as string | undefined)?.trim().replace(/\/+$/, '')
export const cloudEnabled = Boolean(base)
export const canRank = (id: GameId) => id === 'christmas-memory' || id === 'azure-outage'

async function request<T>(path: string, player?: CloudPlayer, body?: unknown): Promise<T> {
  if (!base) throw new Error('Classifica pubblica non configurata.')
  const options: RequestInit = {
    signal: AbortSignal.timeout(6500),
    headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(player ? { Authorization: `Bearer ${player.id}.${player.token}` } : {}) },
  }
  if (body !== undefined) {
    options.method = 'POST'
    options.body = JSON.stringify(body)
  }
  const response = await fetch(`${base}${path}`, options)
  if (!response.ok) throw new Error(`Servizio non disponibile (HTTP ${response.status}).`)
  return response.json() as Promise<T>
}

const credentialKey = (profile: Profile) => `ema-arcade-cloud-v1-${base}-${profile.id}`

export function readCloudPlayer(profile: Profile): CloudPlayer | undefined {
  const saved = localStorage.getItem(credentialKey(profile))
  return saved ? JSON.parse(saved) as CloudPlayer : undefined
}

export async function ensurePlayer(profile: Profile) {
  const saved = readCloudPlayer(profile)
  if (saved) return saved
  const player = await request<CloudPlayer>('/players', undefined, { nickname: profile.nickname })
  localStorage.setItem(credentialKey(profile), JSON.stringify(player))
  return player
}

export const openRound = (player: CloudPlayer, game: GameId, difficulty: Difficulty) =>
  request<CloudRound>('/rounds', player, { game, difficulty })

export const submitRound = (player: CloudPlayer, round: CloudRound, replay: Replay) =>
  request<{ score: number; rank?: number }>(`/rounds/${round.id}/complete`, player, { replay })

export const getBoard = (game: BoardGame, limit: 10 | 100, player?: CloudPlayer) =>
  request<Board>(`/leaderboard?game=${encodeURIComponent(game)}&limit=${limit}`, player)
