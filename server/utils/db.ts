import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from '../db/schema'

let _db: ReturnType<typeof drizzle<typeof schema>> | null = null

export function useDb() {
  if (_db) return _db
  const { databaseUrl } = useRuntimeConfig()
  // Supabase : le pooler (port 6543, mode transaction) ne supporte pas les prepared statements
  const pooled = /pooler\.supabase\.com:6543/.test(databaseUrl)
  const client = postgres(databaseUrl, { max: pooled ? 5 : 10, prepare: !pooled, ssl: /supabase\.co(m)?/.test(databaseUrl) ? 'require' : undefined })
  _db = drizzle(client, { schema })
  return _db
}

export { schema }
