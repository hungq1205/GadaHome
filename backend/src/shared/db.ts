import pg from 'pg';

export const connect = (url = process.env.DATABASE_URL) => {
  if (!url) throw new Error('Set DATABASE_URL, for example postgres://gada:secret@127.0.0.1:5432/gada');
  const pool = new pg.Pool({ connectionString: url });
  pool.on('error', error => console.error('database connection lost:', error.message));   // the pool opens a new one when next asked
  return pool;
};
