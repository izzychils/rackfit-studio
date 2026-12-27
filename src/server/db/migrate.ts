import { shop } from './migrations/001-shop.ts';
import type { Database } from './types.ts';

/** In order. Never edit one that has been released: add the next one. */
const MIGRATIONS: readonly { id: string; sql: string }[] = [{ id: '001-shop', sql: shop }];

/** Any fixed number does, as long as every instance uses the same one. */
const LOCK = 727_225;

/** Splits a script into statements, leaving function bodies between $$ whole. */
export function statements(sql: string): string[] {
  const parts = sql.split('$$');
  const out: string[] = [];
  let current = '';
  parts.forEach((part, i) => {
    if (i % 2 === 1) {
      current += `$$${part}$$`;
      return;
    }
    const pieces = part.split(';');
    pieces.forEach((piece, j) => {
      current += piece;
      if (j === pieces.length - 1) return;
      if (current.trim()) out.push(current.trim());
      current = '';
    });
  });
  if (current.trim()) out.push(current.trim());
  return out;
}

/** Brings a database up to date. Safe to run from several instances at once. */
export async function migrate(db: Database): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.query('select pg_advisory_xact_lock($1)', [LOCK]);
    await tx.query('create table if not exists migrations (id text primary key, applied_at timestamptz not null default now())');
    const { rows } = await tx.query<{ id: string }>('select id from migrations');
    const done = new Set(rows.map((r) => r.id));
    for (const { id, sql } of MIGRATIONS) {
      if (done.has(id)) continue;
      for (const statement of statements(sql)) await tx.query(statement);
      await tx.query('insert into migrations (id) values ($1)', [id]);
    }
  });
}
