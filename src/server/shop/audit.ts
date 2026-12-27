import type { Queryable } from '../db/types.ts';
import type { Actor } from './shop.ts';

export interface AuditEntry {
  action: string;
  entity: string;
  entityId: string;
  reason?: string;
  detail?: Record<string, unknown>;
}

/** Written in the same transaction as the change, so neither exists without the other. */
export async function record(tx: Queryable, vendorId: string, actor: Actor, entry: AuditEntry): Promise<void> {
  await tx.query(
    `insert into audit (vendor_id, actor_id, actor, action, entity, entity_id, reason, detail)
     values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
    [
      vendorId,
      actor.id,
      actor.name,
      entry.action,
      entry.entity,
      entry.entityId,
      entry.reason ?? '',
      entry.detail ? JSON.stringify(entry.detail) : null,
    ],
  );
}
