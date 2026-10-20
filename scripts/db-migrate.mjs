import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { join } from 'node:path';
import pg from 'pg';
if (!process.env.DATABASE_URL && existsSync('.env')) loadEnvFile('.env');
if (!process.env.DATABASE_URL) throw Error('DATABASE_URL is required');
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
try {
 await db.query('CREATE TABLE IF NOT EXISTS schema_migrations(name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ DEFAULT NOW())');
 const dir = join(process.cwd(), 'database/migrations');
 for (const name of (await readdir(dir)).filter((s) => s.endsWith('.sql')).sort()) {
   await db.query('BEGIN');
   try {
     const done = await db.query('SELECT 1 FROM schema_migrations WHERE name=$1', [name]);
     if (!done.rowCount) {
       await db.query(await readFile(join(dir, name), 'utf8'));
       await db.query('INSERT INTO schema_migrations(name) VALUES($1)', [name]);
       console.log('Applied ' + name);
     }
     await db.query('COMMIT');
   } catch (error) { await db.query('ROLLBACK'); throw error; }
 }
} finally { await db.end(); }
