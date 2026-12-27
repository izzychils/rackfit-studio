/** What a query gives back: rows, and how many rows a write touched. */
export interface Result<Row> {
  rows: Row[];
  count: number;
}

/** Runs one statement. Values only ever travel as parameters, never inside the text. */
export interface Queryable {
  query<Row = Record<string, unknown>>(text: string, values?: readonly unknown[]): Promise<Result<Row>>;
}

/**
 * All the shop asks of a database. Hosted Postgres and the one built into this
 * app answer it in the same way, so no query knows which one it is talking to.
 */
export interface Database extends Queryable {
  /** Everything inside happens, or none of it does. */
  transaction<T>(work: (tx: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
  /**
   * `durable` outlives this process. `local` is a folder on this computer.
   * `temporary` is memory: it is gone when the process ends.
   */
  readonly keeps: 'durable' | 'local' | 'temporary';
}
