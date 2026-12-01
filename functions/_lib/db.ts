import { neon } from '@neondatabase/serverless'

type Query = ReturnType<typeof neon>

const clients = new Map<string, Query>()

export function db(databaseUrl: string): Query {
  const cached = clients.get(databaseUrl)
  if (cached) return cached
  const created = neon(databaseUrl)
  clients.set(databaseUrl, created)
  return created
}
