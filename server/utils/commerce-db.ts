import postgres from 'postgres'
import { createError } from 'h3'

let client: ReturnType<typeof postgres> | undefined

/**
 * Server-only PostgreSQL connection.
 * Never expose DATABASE_URL through public runtime config or client code.
 */
export function useCommerceDb() {
  const databaseUrl = process.env.DATABASE_URL

  if (!databaseUrl) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Commerce database is not configured',
    })
  }

  if (!client) {
    client = postgres(databaseUrl, {
      max: 10,
      idle_timeout: 20,
      connect_timeout: 5,
      prepare: false,
    })
  }

  return client
}
