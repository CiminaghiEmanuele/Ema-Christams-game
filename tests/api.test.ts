import { describe, expect, it } from 'vitest'
import { ArcadeService } from '../api/src/services/arcade'
import { Conflict } from '../api/src/models/store'
import type { Operation, Row, Store, Table } from '../api/src/models/store'
import { memoryDeck } from '../src/games/christmas-memory/rules'
import type { Replay } from '../src/types/arcade'

class TestStore implements Store {
  private readonly rows = new Map<string, Row>()
  private sequence = 0
  failRanks = false

  private key(table: Table, partition: string, row: string) { return `${table}:${partition}:${row}` }

  async get(table: Table, partition: string, row: string) {
    const found = this.rows.get(this.key(table, partition, row))
    return found ? { ...found } : undefined
  }

  async transaction(table: Table, ops: Operation[]) {
    if (table === 'ranks' && this.failRanks) throw new Error('Rete di test non disponibile')
    for (const op of ops) {
      const current = this.rows.get(this.key(table, op.row.partitionKey, op.row.rowKey))
      if (op.kind === 'create' ? current : !current || (op.kind === 'replace' && current.etag !== op.row.etag)) throw new Conflict()
    }
    for (const { kind, row } of ops) {
      const key = this.key(table, row.partitionKey, row.rowKey)
      if (kind === 'delete') this.rows.delete(key)
      else this.rows.set(key, { ...row, etag: String(++this.sequence) })
    }
  }

  async *range(table: Table, partition: string, from: string, to: string) {
    const prefix = `${table}:${partition}:`
    for (const [key, value] of [...this.rows].sort(([a], [b]) => a < b ? -1 : 1)) {
      if (key.startsWith(prefix) && value.rowKey >= from && value.rowKey < to) yield { ...value }
    }
  }
}

function game(seed: number, speed = 880): Replay {
  const deck = memoryDeck(seed, 6)
  const moves = [...new Set(deck)].map((face, i) => ({ a: deck.indexOf(face), b: deck.lastIndexOf(face), ms: speed * (i + 1) }))
  return { kind: 'memory', durationMs: moves.at(-1)!.ms, moves }
}

function setup() {
  let now = Date.UTC(2026, 11, 24)
  const store = new TestStore()
  return { api: new ArcadeService(store, () => now), store, advance: (elapsed: number) => { now += elapsed } }
}

describe('API classifica pubblica', () => {
  it('valida autenticazione, formato, replay e orario indipendentemente dai dati del client', async () => {
    const { api, advance } = setup()
    await expect(api.register({ nickname: '<script>' })).rejects.toMatchObject({ status: 400 })
    const { id, token } = await api.register({ nickname: 'Abete' })
    await expect(api.authenticate(`Bearer ${id}.${'0'.repeat(43)}`)).rejects.toMatchObject({ status: 401 })
    const player = await api.authenticate(`Bearer ${id}.${token}`)
    expect(player.id).toBe(id)
    await expect(api.start(id, { game: 'save-christmas', difficulty: 6 })).rejects.toMatchObject({ status: 422 })
    const round = await api.start(id, { game: 'christmas-memory', difficulty: 6 })
    const replay = game(round.seed)
    await expect(api.complete(id, round.id, { replay, score: 10000 })).rejects.toMatchObject({ status: 400 })
    await expect(api.complete(id, round.id, { replay })).rejects.toMatchObject({ status: 422 })
    advance(replay.durationMs)
    const result = await api.complete(id, round.id, { replay })
    expect(result.rank).toBe(1)
    expect(result.score).toBeGreaterThan(7000)
    expect(result.score).toBeLessThan(10000)
    const board = await api.board('total', '10')
    expect(board.rows).toEqual([expect.objectContaining({ nickname: 'Abete', score: result.score, rank: 1 })])
    expect(await api.board('save-christmas', '100')).toEqual({ rows: [], mine: undefined })
  })

  it('registra una sola volta richieste simultanee e rifiuta le sessioni scadute', async () => {
    const { api, advance } = setup()
    const { id, token } = await api.register({ nickname: 'Ginepro' })
    const round = await api.start(id, { game: 'christmas-memory', difficulty: 6 })
    const replay = game(round.seed)
    advance(replay.durationMs + 1)
    const responses = await Promise.all([api.complete(id, round.id, { replay }), api.complete(id, round.id, { replay })])
    expect(responses[0]).toEqual(responses[1])
    const profile = await api.profile(await api.authenticate(`Bearer ${id}.${token}`))
    expect(profile.totals.plays).toBe(1)
    expect(profile.unlocked).toEqual(expect.arrayContaining(['first', 'perfect']))
    await expect(api.complete(id, round.id, { replay: game(round.seed, 900) })).rejects.toMatchObject({ status: 409 })
    const expired = await api.start(id, { game: 'christmas-memory', difficulty: 6 })
    advance(900001)
    await expect(api.complete(id, expired.id, { replay: game(expired.seed) })).rejects.toMatchObject({ status: 410 })
  })

  it('recupera una proiezione non raggiungibile e non sostituisce il record con un punteggio peggiore', async () => {
    const { api, store, advance } = setup()
    const { id, token } = await api.register({ nickname: 'VentoArtico' })
    const first = await api.start(id, { game: 'christmas-memory', difficulty: 6 })
    const good = game(first.seed, 880)
    advance(good.durationMs)
    store.failRanks = true
    await expect(api.complete(id, first.id, { replay: good })).rejects.toThrow('Rete di test non disponibile')
    store.failRanks = false
    const published = await api.complete(id, first.id, { replay: good })
    const second = await api.start(id, { game: 'christmas-memory', difficulty: 6 })
    const slow = game(second.seed, 3000)
    advance(slow.durationMs)
    expect((await api.complete(id, second.id, { replay: slow })).score).toBeLessThan(published.score)
    const board = await api.board('christmas-memory', '100', await api.authenticate(`Bearer ${id}.${token}`))
    expect(board.mine).toMatchObject({ rank: 1, score: published.score })
    expect(board.rows).toHaveLength(1)
  })

  it('limita le richieste basandosi sul tempo del server', async () => {
    const { api, advance } = setup()
    const { id } = await api.register({ nickname: 'RenneSprint' })
    for (let i = 0; i < 18; i++) await api.start(id, { game: 'azure-outage', difficulty: 6 })
    await expect(api.start(id, { game: 'azure-outage', difficulty: 6 })).rejects.toMatchObject({ status: 429 })
    advance(60_000)
    await expect(api.start(id, { game: 'azure-outage', difficulty: 6 })).resolves.toHaveProperty('seed')
  })
})
