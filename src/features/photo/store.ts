import { createStore, useStore } from 'zustand';
import type { PhotoStatus, TryOnView } from '@/domain/try-on/contract';
import { photoApi, PhotoFailure, type PhotoApi } from './client';
import type { PreparedPhoto } from './prepare';

/**
 * Try-ons in flight, keyed by the exact colour they were started for. A slow
 * answer is filed under its own colour, so it can never appear under a newer
 * choice. The photo itself lives in this tab's memory and nowhere else.
 */
export type Attempt =
  | { phase: 'sending'; key: string; startedAt: number }
  | { phase: 'waiting'; key: string; startedAt: number; view: TryOnView }
  | { phase: 'ready'; key: string; view: TryOnView }
  | { phase: 'failed'; key: string; failure: PhotoFailure; /** The job ran and failed, so its key is spent. */ spent: boolean };

export interface PhotoState {
  photo: PreparedPhoto | null;
  attempts: Readonly<Record<string, Attempt>>;
  status: PhotoStatus | null;
}

export interface PhotoActions {
  loadStatus: () => Promise<void>;
  usePhoto: (photo: PreparedPhoto) => void;
  /** Starts a try-on, or retries a failed one. Does nothing while one runs. */
  run: (variantId: string) => Promise<void>;
  discard: (variantId: string) => void;
  /** Forgets the photo and results here and on the server. */
  clear: () => Promise<void>;
}

/**
 * A fresh idempotency key. crypto.randomUUID would be shorter, but browsers only
 * offer it on https and localhost, not to a phone testing over the local network.
 */
const randomKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

const POLL_MS = 2500;
/** Roughly half a minute of dropped connections. */
const MAX_MISSES = 12;

interface Options {
  api?: PhotoApi;
  sleep?: (ms: number) => Promise<void>;
  newKey?: () => string;
  now?: () => number;
}

export function createPhotoStore({
  api = photoApi,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  newKey = randomKey,
  now = Date.now,
}: Options = {}) {
  const running = new Map<string, AbortController>();

  return createStore<PhotoState & PhotoActions>()((set, get) => {
    const write = (variantId: string, attempt: Attempt | null) =>
      set((s) => {
        const { [variantId]: _old, ...rest } = s.attempts;
        return { attempts: attempt ? { ...rest, [variantId]: attempt } : rest };
      });
    const stop = (variantId: string) => {
      running.get(variantId)?.abort();
      running.delete(variantId);
    };
    const asFailure = (error: unknown) =>
      error instanceof PhotoFailure ? error : new PhotoFailure('INTERNAL', 'Something went wrong. Try again in a moment.', true);

    async function follow(variantId: string, key: string, startedAt: number, first: TryOnView, signal: AbortSignal) {
      let view = first;
      let misses = 0;
      while (view.status === 'pending') {
        write(variantId, { phase: 'waiting', key, startedAt, view });
        await sleep(POLL_MS);
        if (signal.aborted) return;
        try {
          view = await api.check(view.id, signal);
          misses = 0;
        } catch (error) {
          if (signal.aborted) return;
          const failure = asFailure(error);
          const gone = failure.code === 'NOT_FOUND' || failure.code === 'SESSION_REQUIRED';
          if (gone || ++misses >= MAX_MISSES) return write(variantId, { phase: 'failed', key, failure, spent: gone });
        }
        if (signal.aborted) return;
      }
      if (view.status === 'ready') return write(variantId, { phase: 'ready', key, view });
      const f = view.failure;
      write(variantId, {
        phase: 'failed',
        key,
        spent: true,
        failure: new PhotoFailure(
          f?.code ?? 'GENERATION_FAILED',
          f?.message ?? 'The try-on did not finish.',
          f?.retryable ?? true,
        ),
      });
    }

    return {
      photo: null,
      attempts: {},
      status: null,

      loadStatus: async () => {
        // If this fails, sending will say why. Browsing should not.
        const status = await api.status().catch(() => null);
        if (status) set({ status });
      },

      usePhoto: (photo) => {
        for (const id of [...running.keys()]) stop(id);
        get().photo?.release();
        // Earlier results belong to the earlier photo.
        set({ photo, attempts: {} });
      },

      run: async (variantId) => {
        const { photo, attempts } = get();
        const before = attempts[variantId];
        if (!photo || before?.phase === 'sending' || before?.phase === 'waiting') return;
        // Retrying a request that never finished reuses its key, so a job the
        // server did start is found again instead of being paid for twice.
        const key = before?.phase === 'failed' && !before.spent ? before.key : newKey();
        const controller = new AbortController();
        stop(variantId);
        running.set(variantId, controller);
        const startedAt = now();
        write(variantId, { phase: 'sending', key, startedAt });
        try {
          const view = await api.start({ variantId, key, photo: photo.blob, signal: controller.signal });
          if (controller.signal.aborted) return;
          await follow(variantId, key, startedAt, view, controller.signal);
        } catch (error) {
          if (!controller.signal.aborted) write(variantId, { phase: 'failed', key, failure: asFailure(error), spent: false });
        } finally {
          if (running.get(variantId) === controller) running.delete(variantId);
          void get().loadStatus();
        }
      },

      discard: (variantId) => {
        stop(variantId);
        write(variantId, null);
      },

      clear: async () => {
        for (const id of [...running.keys()]) stop(id);
        get().photo?.release();
        set({ photo: null, attempts: {} });
        await api.clear();
        void get().loadStatus();
      },
    };
  });
}

/** Outlives the photo room, so a try-on keeps going while the shopper browses. */
export const photoStore = createPhotoStore();
export const usePhotos = <T>(selector: (state: PhotoState & PhotoActions) => T): T => useStore(photoStore, selector);
