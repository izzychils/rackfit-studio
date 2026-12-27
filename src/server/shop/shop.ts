import type { Database, Queryable } from '../db/types.ts';
import type { Logger } from '../log.ts';
import type { PaymentProvider } from '../payments/types.ts';
import type { LinkSigner } from './ids.ts';

/** This site runs one shop. Every row still says whose it is, so more can join later. */
export const VENDOR = 'rackfit';
export const STORE = 'rackfit-main';

/** What every part of the shop works with. Tests pass their own clock and database. */
export interface Shop {
  db: Database;
  now: () => Date;
  log: Logger;
  links: LinkSigner;
  /** Null when nothing can be paid for. */
  payments: PaymentProvider | null;
  vendorId: string;
  /** Tells the pages that names, prices or stock changed. */
  onCatalogueChange: () => void;
}

/** Who did something, for the record. */
export interface Actor {
  id: string;
  name: string;
}
export const SYSTEM: Actor = { id: 'system', name: 'RackFit' };

/** A write that expects exactly the row somebody was looking at. */
export type Tx = Queryable;
