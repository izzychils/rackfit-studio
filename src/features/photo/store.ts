import { createStore, useStore } from 'zustand';
import type { PhotoStatus, TryOnView } from '@/domain/try-on/contract';
import { FAILURES } from '@/domain/try-on/failures';
import { newKey as randomKey } from '@/lib/api';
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
  | {
      phase: 'failed';
      key: string;
      failure: PhotoFailure;
      /** The job ran and failed, so its key is spent. */
      spent: boolean;
      /** When the server will listen again, if it asked us to wait. */
      retryAt: number | null;
    };

export interface PhotoState {
  photo: PreparedPhoto | null;
  attempts: Readonly<Record<string, Attempt>>;
  status: PhotoStatus | null;
  /** Set when no try-on can start this visit, e.g. the site is out of credits. */
  closed: string | null;
}

export interface PhotoActions {
  loadStatus: () => Promise<void>;
  usePhoto: (photo: PreparedPhoto) => void;
  /** Starts a try-on, or retries a failed one. Does nothing while one runs. */
  run: (variantId: string) => Promise<void>;
  discard: (variantId: string) => void;
  /** Asks why a finished picture would not load. */
  recheck: (variantId: string) => Promise<void>;
  /** Forgets the photo and results here and on the server. */
  clear: () => Promise<void>;
}

const POLL_MS = 2500;
/** Roughly half a minute of dropped connections. */
const MAX_MISSES = 12;
/** Failures that trying again today cannot fix, whatever the photo. */
const CLOSES = new Set<PhotoFailure['code']>(['PROVIDER_NOT_CONFIGURED', 'PROVIDER_OUT_OF_CREDITS']);
/** The API has lost sight of the photo it was sent before. We still have it, so it can go again. */
const FORGOTTEN = new Set<PhotoFailure['code']>(['INVALID_REQUEST', 'NOT_FOUND', 'EXPIRED', 'UNSUPPORTED_IMAGE']);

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
  const secondTry = new Set<string>();
  /** The last try-on that worked with the photo in use. The next piece goes on the same photo without sending it again. */
  let previousId: string | null = null;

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
    const fail = (variantId: string, key: string, failure: PhotoFailure, spent: boolean) => {
      const wait = failure.retryAfterSeconds;
      write(variantId, { phase: 'failed', key, failure, spent, retryAt: wait === null ? null : now() + wait * 1000 });
      if (CLOSES.has(failure.code)) set({ closed: failure.message });
    };
    /** Files a finished job. The reply is a 200 even when the try-on failed. */
    const settle = (variantId: string, key: string, view: TryOnView) => {
      if (view.status === 'ready') {
        previousId = view.id;
        return write(variantId, { phase: 'ready', key, view });
      }
      const code = view.failure?.code ?? (view.status === 'expired' ? 'EXPIRED' : 'GENERATION_FAILED');
      const { message, retryable } = view.failure ?? FAILURES[code];
      fail(variantId, key, new PhotoFailure(code, message, retryable), true);
    };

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
          if (gone || ++misses >= MAX_MISSES) return fail(variantId, key, failure, gone);
        }
        if (signal.aborted) return;
      }
      settle(variantId, key, view);
    }

    return {
      photo: null,
      attempts: {},
      status: null,
      closed: null,

      loadStatus: async () => {
        // If this fails, sending will say why. Browsing should not.
        const status = await api.status().catch(() => null);
        if (status) set({ status });
      },

      usePhoto: (photo) => {
        for (const id of [...running.keys()]) stop(id);
        get().photo?.release();
        secondTry.clear();
        previousId = null;
        // Earlier results belong to the earlier photo.
        set({ photo, attempts: {} });
      },

      run: async (variantId) => {
        const { photo, attempts } = get();
        const before = attempts[variantId];
        // The mannequin is not a person, and a try-on of it would cost somebody one of theirs.
        if (!photo || photo.practice || before?.phase === 'sending' || before?.phase === 'waiting') return;
        // Retrying a request that never finished reuses its key, so a job the
        // server did start is found again instead of being paid for twice.
        let key = before?.phase === 'failed' && !before.spent ? before.key : newKey();
        const controller = new AbortController();
        stop(variantId);
        running.set(variantId, controller);
        const startedAt = now();
        write(variantId, { phase: 'sending', key, startedAt });
        try {
          const { signal } = controller;
          const view = await (previousId
            ? api.start({ variantId, key, photo: { previousId }, signal }).catch((error: unknown) => {
                if (!(error instanceof PhotoFailure) || !FORGOTTEN.has(error.code)) throw error;
                previousId = null;
                key = newKey();
                write(variantId, { phase: 'sending', key, startedAt });
                return api.start({ variantId, key, photo: photo.blob, signal });
              })
            : api.start({ variantId, key, photo: photo.blob, signal }));
          if (controller.signal.aborted) return;
          await follow(variantId, key, startedAt, view, controller.signal);
          const after = get().attempts[variantId];
          if (after?.phase === 'failed' && after.failure.code === 'TIMED_OUT' && !secondTry.has(variantId)) {
            // One quiet second try. After that it is the shopper's decision.
            secondTry.add(variantId);
            running.delete(variantId);
            await get().run(variantId);
          }
        } catch (error) {
          if (!controller.signal.aborted) fail(variantId, key, asFailure(error), false);
        } finally {
          if (running.get(variantId) === controller) running.delete(variantId);
          void get().loadStatus();
        }
      },

      discard: (variantId) => {
        stop(variantId);
        write(variantId, null);
      },

      recheck: async (variantId) => {
        const attempt = get().attempts[variantId];
        if (attempt?.phase !== 'ready') return;
        try {
          const view = await api.check(attempt.view.id);
          // Still ready: the picture failed to load on the way, so load it again.
          if (view.status !== 'pending') settle(variantId, attempt.key, view);
        } catch (error) {
          fail(variantId, attempt.key, asFailure(error), true);
        }
      },

      clear: async () => {
        for (const id of [...running.keys()]) stop(id);
        get().photo?.release();
        previousId = null;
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
