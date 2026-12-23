import pg from 'pg';
import { handle } from '../src/server.js';

// POSTGRES_URL is what Vercel sets when a Supabase project is connected.
const address = process.env.POSTGRES_URL || process.env.DATABASE_URL;
let db;
if (address) {
  const url = new URL(address);
  const local = ['localhost', '127.0.0.1'].includes(url.hostname);
  // Supabase signs its certificates with its own authority, which Node does not know. The
  // connection is encrypted but the certificate is not checked, as with libpq's sslmode=require.
  url.searchParams.delete('sslmode');
  const pool = new pg.Pool({ connectionString: url.href, ssl: local ? false : { rejectUnauthorized: false }, max: 3, idleTimeoutMillis: 5000, connectionTimeoutMillis: 8000 });
  pool.on('error', (e) => console.error('database', e.message));
  db = async (text, params) => (await pool.query(text, params)).rows;
}
const env = { ...process.env, db };

export default { fetch: (request) => handle(request, env) };
