import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { PGlite, Transaction } from '@electric-sql/pglite';
import type { Database, Queryable, Result } from './types.ts';

/** Same reading of numbers and days as the hosted driver. */
const parsers = { 20: Number, 1082: (day: string) => day };

const wrap = (db: PGlite | Transaction): Queryable => ({
  async query<Row>(text: string, values: readonly unknown[] = []): Promise<Result<Row>> {
    const reply = await db.query<Row>(text, [...values], { parsers });
    return { rows: reply.rows, count: reply.affectedRows || reply.rows.length };
  },
});

/**
 * Postgres running inside this process, for a computer without a database
 * server. Give it a folder to keep what it learns, or nothing to forget it.
 */
export async function openEmbedded(folder: string | null): Promise<Database> {
  const { PGlite } = await import('@electric-sql/pglite');
  if (folder) await mkdir(dirname(folder), { recursive: true });
  const db = await PGlite.create(folder ?? 'memory://');
  return {
    ...wrap(db),
    keeps: folder ? 'local' : 'temporary',
    transaction: (work) => db.transaction((tx) => work(wrap(tx))),
    close: () => db.close(),
  };
}
