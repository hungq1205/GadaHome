import pg from 'pg';

export const connect = (url = process.env.DATABASE_URL) => {
  if (!url) throw new Error('Set DATABASE_URL, for example postgres://gada:secret@127.0.0.1:5432/gada');
  return new pg.Pool({ connectionString: url });
};
