import { odata, TableClient } from '@azure/data-tables'
import type { TransactionAction } from '@azure/data-tables'
import { DefaultAzureCredential, ManagedIdentityCredential } from '@azure/identity'
import { Conflict } from '../models/store'
import type { Operation, Row, Store, Table } from '../models/store'

const names = { state: 'ArcadeState', ranks: 'ArcadeRanks' } as const

function storageStatus(error: unknown) {
  return error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
}

export async function tablesFromEnv(): Promise<Store> {
  const connection = process.env.ARCADE_TABLE_CONNECTION
  const local = Boolean(connection) && !process.env.WEBSITE_INSTANCE_ID
  const endpoint = process.env.ARCADE_TABLE_ENDPOINT
  if (!local && (!endpoint || new URL(endpoint).protocol !== 'https:')) {
    throw new Error('ARCADE_TABLE_ENDPOINT deve essere un URL HTTPS in modalità cloud.')
  }
  const identity = process.env.WEBSITE_INSTANCE_ID
    ? new ManagedIdentityCredential(process.env.AZURE_CLIENT_ID ? { clientId: process.env.AZURE_CLIENT_ID } : {})
    : new DefaultAzureCredential()
  const get = (name: string) => local
    ? TableClient.fromConnectionString(connection!, name, { allowInsecureConnection: true })
    : new TableClient(endpoint!, name, identity)
  const clients = { state: get(names.state), ranks: get(names.ranks) }
  if (local) await Promise.all(Object.values(clients).map(client => client.createTable()))
  return new TableStore(clients)
}

export class TableStore implements Store {
  constructor(private readonly clients: Record<Table, TableClient>) {}

  async get(table: Table, partition: string, key: string): Promise<Row | undefined> {
    try {
      const data = await this.clients[table].getEntity<{ payload: string }>(partition, key)
      return { partitionKey: partition, rowKey: key, payload: data.payload, etag: data.etag }
    } catch (error) {
      if (storageStatus(error) === 404) return undefined
      throw error
    }
  }

  async transaction(table: Table, ops: Operation[]) {
    const actions = ops.map((op): TransactionAction => {
      const { partitionKey, rowKey, payload } = op.row
      const entity = { partitionKey, rowKey, payload }
      if (op.kind === 'create') return ['create', entity]
      if (op.kind === 'delete') return ['delete', entity]
      return ['update', entity, 'Replace', { etag: op.row.etag }]
    })
    try {
      await this.clients[table].submitTransaction(actions)
    } catch (error) {
      if ([409, 412].includes(Number(storageStatus(error)))) throw new Conflict('Scrittura concorrente.')
      throw error
    }
  }

  async *range(table: Table, partition: string, from: string, to: string): AsyncIterable<Row> {
    const entities = this.clients[table].listEntities<{ payload: string }>({
      queryOptions: { filter: odata`PartitionKey eq ${partition} and RowKey ge ${from} and RowKey lt ${to}` },
    })
    for await (const row of entities) {
      if (!row.rowKey) throw new Error('Riga della classifica senza chiave.')
      yield { partitionKey: partition, rowKey: row.rowKey, payload: row.payload, etag: row.etag }
    }
  }
}
