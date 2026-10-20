import pg from 'pg';
import { createError } from 'h3';
let pool: pg.Pool | undefined;
export function getDatabase(): pg.Pool {
 if (!process.env.DATABASE_URL) throw createError({ statusCode: 503, statusMessage: 'Database is not configured' });
 pool ||= new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 8, connectionTimeoutMillis: 5000 });
 return pool;
}
