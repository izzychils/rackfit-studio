import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiFailure } from '@/lib/api';

export interface Resource<T> {
  /** The last good answer. It stays while a newer one loads. */
  data: T | null;
  error: ApiFailure | null;
  loading: boolean;
  reload: () => void;
}

export const asFailure = (error: unknown): ApiFailure =>
  error instanceof ApiFailure ? error : new ApiFailure(0, 'Something went wrong. Try again.');

/** Loads something, and loads it again whenever `key` changes. */
export function useResource<T>(key: string, load: () => Promise<T>): Resource<T> {
  const [turn, setTurn] = useState(0);
  const [state, setState] = useState<{ data: T | null; error: ApiFailure | null; settled: string | null }>({
    data: null,
    error: null,
    settled: null,
  });
  const latest = useRef(load);
  useEffect(() => {
    latest.current = load;
  }, [load]);
  const wanted = `${key}#${turn}`;
  useEffect(() => {
    let current = true;
    latest.current().then(
      (data) => current && setState({ data, error: null, settled: wanted }),
      (error: unknown) => current && setState((s) => ({ ...s, error: asFailure(error), settled: wanted })),
    );
    return () => {
      current = false;
    };
  }, [wanted]);
  const reload = useCallback(() => setTurn((t) => t + 1), []);
  return { data: state.data, error: state.error, loading: state.settled !== wanted, reload };
}

/** One change at a time, with its error kept for the form that asked. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiFailure | null>(null);
  const run = useCallback(async (work: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      await work();
      return true;
    } catch (caught) {
      setError(asFailure(caught));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  /** What the API said about one field. "colourways.0.id" counts for "colourways". */
  const fieldError = (name: string): string | undefined =>
    error?.fields.find((f) => f.field === name || f.field.startsWith(`${name}.`))?.message.replace(/^Value error, /, '');
  return { busy, error, run, fieldError };
}
