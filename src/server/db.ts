import pg from 'pg';

export type Db = pg.Pool;

export function createPool(connectionString: string): Db {
  const pool = new pg.Pool({
    connectionString,
    max: 10,
    // Generous enough for a suspended Neon database to wake up.
    connectionTimeoutMillis: 15_000,
  });
  // Hosted databases drop idle connections. Without a listener that would
  // crash the process; the pool replaces the connection by itself.
  pool.on('error', (err) => console.error('Idle database connection lost:', err.message));
  return pool;
}

export async function withTransaction<T>(
  pool: Db,
  work: (client: pg.PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  let result: T;
  try {
    await client.query('BEGIN');
    result = await work(client);
    await client.query('COMMIT');
  } catch (err) {
    // Closing the connection rolls back, and also covers a broken connection.
    client.release(true);
    throw err;
  }
  client.release();
  return result;
}
