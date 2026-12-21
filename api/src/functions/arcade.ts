import { app } from '@azure/functions'
import type { HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions'
import { ApiError, ArcadeService } from '../services/arcade'
import { tablesFromEnv } from '../services/tableStore'

let service: Promise<ArcadeService> | undefined

async function json(request: HttpRequest): Promise<unknown> {
  const max = 48_000
  if (Number(request.headers.get('content-length')) > max) throw new ApiError(413, 'too_large', 'Richiesta troppo grande.')
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    throw new ApiError(415, 'content_type', 'È richiesto un documento JSON.')
  }
  const text = await request.text()
  if (Buffer.byteLength(text) > max) throw new ApiError(413, 'too_large', 'Richiesta troppo grande.')
  try { return JSON.parse(text) }
  catch { throw new ApiError(400, 'json', 'JSON non valido.') }
}

export async function handler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const start = Date.now()
  const route = request.params.route ?? ''
  const kind = route.split('/')[0]
  let status = 200
  const headers: Record<string, string> = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
  try {
    service ??= tablesFromEnv().then(store => new ArcadeService(store)).catch(error => { service = undefined; throw error })
    const api = await service
    const authorization = request.headers.get('authorization')
    if (request.method === 'POST' && route === 'players') {
      status = 201
      return { status, headers, jsonBody: await api.register(await json(request)) }
    }
    if (request.method === 'POST' && route === 'rounds') {
      const player = await api.authenticate(authorization)
      status = 201
      return { status, headers, jsonBody: await api.start(player.id, await json(request)) }
    }
    const complete = /^rounds\/([a-f0-9-]+)\/complete$/.exec(route)
    if (request.method === 'POST' && complete) {
      const player = await api.authenticate(authorization)
      return { status, headers, jsonBody: await api.complete(player.id, complete[1], await json(request)) }
    }
    if (request.method === 'GET' && route === 'leaderboard') {
      const player = authorization ? await api.authenticate(authorization) : undefined
      const game = request.query.get('game') ?? 'total'
      return { status, headers, jsonBody: await api.board(game, request.query.get('limit') ?? '10', player) }
    }
    if (request.method === 'GET' && (route === 'profile' || route === 'achievements')) {
      const player = await api.profile(await api.authenticate(authorization))
      return { status, headers, jsonBody: route === 'profile' ? player : { unlocked: player.unlocked } }
    }
    throw new ApiError(404, 'route', 'Percorso non disponibile.')
  } catch (error) {
    if (error instanceof ApiError) {
      status = error.status
      if (status === 429 || status === 503) headers['Retry-After'] = status === 429 ? '60' : '2'
      return { status, headers, jsonBody: { code: error.code, message: error.message } }
    }
    status = 503
    context.error(JSON.stringify({ event: 'arcade.storage_error', method: request.method, route: kind, status, durationMs: Date.now() - start, error: error instanceof Error ? error.name : 'UnknownError' }))
    return { status, headers, jsonBody: { code: 'store_unavailable', message: 'Archivio temporaneamente non disponibile.' } }
  } finally {
    context.log(JSON.stringify({ event: 'arcade.response', method: request.method, route: kind, status, durationMs: Date.now() - start }))
  }
}

app.http('arcade', { methods: ['GET', 'POST'], authLevel: 'anonymous', route: 'arcade/{*route}', handler })
