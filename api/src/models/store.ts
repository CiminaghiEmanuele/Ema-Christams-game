export type Table = 'state' | 'ranks'
export type Row = { partitionKey: string; rowKey: string; payload: string; etag?: string }
export type Operation =
  | { kind: 'create' | 'delete'; row: Row }
  | { kind: 'replace'; row: Row & { etag: string } }

export interface Store {
  get(table: Table, partition: string, key: string): Promise<Row | undefined>
  transaction(table: Table, ops: Operation[]): Promise<void>
  range(table: Table, partition: string, from: string, to: string): AsyncIterable<Row>
}

export class Conflict extends Error {}

export function encode<T>(partitionKey: string, rowKey: string, value: T): Row {
  return { partitionKey, rowKey, payload: JSON.stringify(value) }
}

export function decode<T>(row: Row): T {
  return JSON.parse(row.payload) as T
}

export function version(row: Row): Row & { etag: string } {
  if (!row.etag) throw new Error('Manca la versione del record.')
  return { ...row, etag: row.etag }
}
