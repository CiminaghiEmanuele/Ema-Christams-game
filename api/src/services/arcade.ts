import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { applyResult, newProfile, totalScore, validateNickname } from '../../../src/services/profile'
import type { Profile } from '../../../src/services/profile'
import { gameIds } from '../../../src/types/arcade'
import type { Difficulty, GameId } from '../../../src/types/arcade'
import { Conflict, decode, encode, version } from '../models/store'
import type { Operation, Row, Store } from '../models/store'
import { isDifficulty, isRanked, object, readReplay, verifyReplay } from './verify'
import type { RankedGame } from './verify'

type Player = { tokenHash: string; profile: Profile }
type Round = {
  game: RankedGame; difficulty: Difficulty; seed: number; start: number; expires: number;
  completed?: { digest: string; score: number; publicRecord: Profile }
}
type RankGame = GameId | 'total'
type RankRecord = { id: string; nickname: string; score: number; date: string }
type RankIndex = { key: string }

const idPattern = '[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}'
const bearer = new RegExp(`^Bearer (${idPattern})\\.([a-zA-Z0-9_-]{43})$`)
const roundPattern = new RegExp(`^${idPattern}$`)
const hash = (value: string) => createHash('sha256').update(value).digest('hex')
const keyFor = (game: RankGame, value: RankRecord) =>
  `s!${((game === 'total' ? 60000 : 10000) - value.score).toString().padStart(5, '0')}!${value.date.replace(/:/g, '')}!${value.id}`

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message) }
}
const invalid = (message: string) => new ApiError(400, 'invalid', message)
const unavailable = () => new ApiError(503, 'retry', 'Scrittura temporaneamente non disponibile. Riprova.')

export class ArcadeService {
  constructor(private readonly store: Store, private readonly now = Date.now) {}

  async register(value: unknown) {
    await this.limit('registrazioni', 80)
    if (!object(value) || typeof value.nickname !== 'string' || value.nickname.length > 64) throw invalid('Nickname richiesto.')
    const parsed = validateNickname(value.nickname)
    if (parsed.error !== undefined) throw invalid(parsed.error)
    const id = randomUUID()
    const token = randomBytes(32).toString('base64url')
    const player: Player = { tokenHash: hash(token), profile: newProfile(id, parsed.value) }
    await this.store.transaction('state', [{ kind: 'create', row: encode(id, 'profile', player) }])
    return { id, token }
  }

  async authenticate(header: string | null) {
    const match = header ? bearer.exec(header) : null
    if (!match) throw new ApiError(401, 'unauthorized', 'Passaporto anonimo non valido.')
    const [, id, token] = match
    const row = await this.store.get('state', id, 'profile')
    if (row) {
      const value = decode<Player>(row)
      if (timingSafeEqual(Buffer.from(hash(token), 'hex'), Buffer.from(value.tokenHash, 'hex'))) return { id, value }
    }
    throw new ApiError(401, 'unauthorized', 'Passaporto anonimo non valido.')
  }

  async start(id: string, value: unknown) {
    await this.limit(`start!${id}`, 18)
    if (!object(value) || !isRanked(value.game)) throw new ApiError(422, 'local_only', 'Questo gioco non accetta risultati pubblici.')
    if (!isDifficulty(value.difficulty)) throw invalid('Difficoltà non valida.')
    const round = randomUUID()
    const start = this.now()
    const seed = randomBytes(4).readUInt32LE()
    const data: Round = { game: value.game, difficulty: value.difficulty, seed, start, expires: start + 15 * 60_000 }
    await this.store.transaction('state', [{ kind: 'create', row: encode(id, `round!${round}`, data) }])
    return { id: round, seed, expiresAt: new Date(data.expires).toISOString() }
  }

  async complete(id: string, roundId: string, value: unknown) {
    await this.limit(`complete!${id}`, 36)
    if (!roundPattern.test(roundId) || !object(value) || Object.keys(value).length !== 1) throw invalid('Sessione o risultato non valido.')
    const replay = readReplay(value.replay)
    if (!replay) throw invalid('Ripetizione non valida.')
    const digest = hash(JSON.stringify(replay))
    const roundKey = `round!${roundId}`
    const accepted = await this.retry(async () => {
      const [sessionRow, playerRow] = await Promise.all([this.store.get('state', id, roundKey), this.store.get('state', id, 'profile')])
      if (!sessionRow || !playerRow) throw new ApiError(404, 'not_found', 'Sessione online non trovata.')
      const session = decode<Round>(sessionRow)
      if (session.completed) {
        if (session.completed.digest !== digest) throw new ApiError(409, 'already_completed', 'Questa sessione è già chiusa.')
        return { game: session.game, ...session.completed }
      }
      const now = this.now()
      if (now > session.expires) throw new ApiError(410, 'expired', 'Sessione scaduta.')
      if (replay.durationMs > now - session.start + 350) throw new ApiError(422, 'invalid_replay', 'Tempi di gioco impossibili.')
      const result = verifyReplay(session.game, session.seed, session.difficulty, replay)
      if (!result) throw new ApiError(422, 'invalid_replay', 'La ripetizione non corrisponde alle regole della sessione.')
      const player = decode<Player>(playerRow)
      const publicRecord = applyResult(player.profile, session.game, result, new Date(now).toISOString())
      const completed = { digest, score: result.score, publicRecord }
      await this.store.transaction('state', [
        this.replace(sessionRow, { ...session, completed }),
        this.replace(playerRow, { ...player, profile: publicRecord }),
      ])
      return { game: session.game, ...completed }
    })
    await this.project(accepted.publicRecord)
    const mine = await this.position(accepted.game, id)
    return { score: accepted.score, rank: mine?.rank }
  }

  async profile(player: { id: string; value: Player }) {
    await this.limit(`read!${player.id}`, 120)
    await this.project(player.value.profile)
    return player.value.profile
  }

  async board(game: string, limit: string, player?: { id: string; value: Player }) {
    if ((game !== 'total' && !gameIds.some(id => id === game)) || !['10', '100'].includes(limit)) throw invalid('Filtro classifica non valido.')
    const category = game as RankGame
    await this.limit(`board!${player?.id ?? 'public'}`, player ? 120 : 500)
    if (player) await this.project(player.value.profile)
    const rows = []
    for await (const row of this.store.range('ranks', category, 's!', 's"')) {
      rows.push({ ...decode<RankRecord>(row), rank: rows.length + 1 })
      if (rows.length >= Number(limit)) break
    }
    const mine = player ? rows.find(row => row.id === player.id) ?? await this.position(category, player.id) : undefined
    return { rows, mine }
  }

  private async position(game: RankGame, id: string) {
    const index = await this.store.get('ranks', game, `i!${id}`)
    if (!index) return undefined
    const { key } = decode<RankIndex>(index)
    const found = await this.store.get('ranks', game, key)
    if (!found) return undefined
    let rank = 1
    for await (const row of this.store.range('ranks', game, 's!', key)) {
      if (row.rowKey !== key) rank++
    }
    return { ...decode<RankRecord>(found), rank }
  }

  private async project(profile: Profile) {
    const entries = Object.entries(profile.records).filter(([id]) => isRanked(id)) as [RankedGame, NonNullable<Profile['records'][RankedGame]>][]
    if (!entries.length) return
    const date = entries.map(([, record]) => record.date).sort().at(-1)!
    await Promise.all([...entries.map(([game, record]) => this.projectEntry(game, profile, record.score, record.date)),
      this.projectEntry('total', profile, totalScore(profile), date)])
  }

  private projectEntry(game: RankGame, profile: Profile, score: number, date: string) {
    return this.retry(async () => {
      const value = { id: profile.id, nickname: profile.nickname, score, date }
      const key = keyFor(game, value)
      const id = `i!${profile.id}`
      const index = await this.store.get('ranks', game, id)
      const newRank: Operation = { kind: 'create', row: encode(game, key, value) }
      if (!index) return this.store.transaction('ranks', [{ kind: 'create', row: encode(game, id, { key }) }, newRank])
      const current = decode<RankIndex>(index)
      if (key >= current.key) return
      const old = await this.store.get('ranks', game, current.key)
      if (!old) throw new Conflict('La posizione è cambiata.')
      // The index ETag protects both score rows in this same-partition transaction.
      await this.store.transaction('ranks', [this.replace(index, { key }), { kind: 'delete', row: old }, newRank])
    })
  }

  private limit(bucket: string, max: number) {
    return this.retry(async () => {
      // A fixed-window counter with a single row per bucket; it doesn't depend on forwarded headers.
      const slot = Math.floor(this.now() / 60_000)
      const row = await this.store.get('state', 'rate', bucket)
      const previous = row && decode<{ slot: number; count: number }>(row)
      const count = previous?.slot === slot ? previous.count + 1 : 1
      if (count > max) throw new ApiError(429, 'rate_limit', 'Riprova tra un minuto.')
      const state = { slot, count }
      await this.store.transaction('state', [row ? this.replace(row, state) : { kind: 'create', row: encode('rate', bucket, state) }])
    })
  }

  private replace<T>(row: Row, data: T): Operation {
    return { kind: 'replace', row: { ...version(row), payload: JSON.stringify(data) } }
  }

  private async retry<T>(callback: () => Promise<T>): Promise<T> {
    for (let i = 0; i < 5; i++) {
      try { return await callback() }
      catch (error) {
        if (!(error instanceof Conflict)) throw error
        if (i === 4) throw unavailable()
        await new Promise(resolve => setTimeout(resolve, (1 << i) * 11 + randomBytes(1)[0] % 11))
      }
    }
    throw unavailable()
  }
}
