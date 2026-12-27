import pg from 'pg';
import type { Database, Queryable, Result } from './types.ts';

// Money is counted in kobo and never gets near the end of a safe integer.
pg.types.setTypeParser(pg.types.builtins.INT8, Number);
// A date is a day on the calendar, not a moment. Keep it as written.
pg.types.setTypeParser(pg.types.builtins.DATE, (day) => day);

const wrap = (client: Pick<pg.Pool | pg.PoolClient, 'query'>): Queryable => ({
  async query<Row>(text: string, values: readonly unknown[] = []): Promise<Result<Row>> {
    const reply = await client.query(text, [...values]);
    return { rows: reply.rows as Row[], count: reply.rowCount ?? 0 };
  },
});

/** Hosted Postgres, reached by its connection string. */
export function openPostgres(connectionString: string): Database {
  // One serverless instance serves few requests at once, and the database has few seats.
  const pool = new pg.Pool({ connectionString, max: 4, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 8000 });
  // A dropped idle connection is replaced on the next query. Without this it would end the process.
  pool.on('error', () => undefined);
  return {
    ...wrap(pool),
    keeps: 'durable',
    async transaction(work) {
      const client = await pool.connect();
      try {
        await client.query('begin');
        const value = await work(wrap(client));
        await client.query('commit');
        return value;
      } catch (error) {
        await client.query('rollback').catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}
