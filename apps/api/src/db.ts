import pg from 'pg';
// Koneksi Supabase/PostGIS. DATABASE_URL dari .env, tidak pernah di kode.
const { Pool } = pg;
export const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
  : null;
export const dbReady = () => pool !== null;
