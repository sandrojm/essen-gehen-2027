import { neon } from '@neondatabase/serverless';
import { handle } from '../src/server.js';

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const sql = url && neon(url);
const env = { ...process.env, db: sql && ((text, params) => sql.query(text, params)) };

export default { fetch: (request) => handle(request, env) };
