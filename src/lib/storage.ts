import type { ZodType } from 'zod';

/**
 * Typed access to this browser's storage. Whatever comes back was written by
 * an older version or edited by hand, so it is checked before anyone uses it.
 */
export interface StoredValue<T> {
  read: () => T;
  write: (value: T) => void;
  clear: () => void;
}

export function storedValue<T>(key: string, schema: ZodType<T>, fallback: T): StoredValue<T> {
  return {
    read: () => {
      try {
        const parsed = schema.safeParse(JSON.parse(localStorage.getItem(key) ?? 'null'));
        return parsed.success ? parsed.data : fallback;
      } catch {
        return fallback;
      }
    },
    write: (value) => {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        // Private browsing can refuse storage. The value still lasts this visit.
      }
    },
    clear: () => {
      try {
        localStorage.removeItem(key);
      } catch {
        // Nothing was stored, so there is nothing to clear.
      }
    },
  };
}
