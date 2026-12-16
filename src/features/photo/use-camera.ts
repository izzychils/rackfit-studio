import { useCallback, useEffect, useRef, useState } from 'react';

export type CameraState = 'starting' | 'live' | 'denied' | 'missing' | 'insecure' | 'failed';
export type Lens = 'user' | 'environment';

const REASONS: Record<string, CameraState> = {
  NotAllowedError: 'denied',
  SecurityError: 'denied',
  NotFoundError: 'missing',
  OverconstrainedError: 'missing',
};

/**
 * Owns the camera for as long as the component is on screen. Tracks stop on
 * close, on a route change, when the tab is hidden, and when switching lens.
 */
export function useCamera() {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [lens, setLens] = useState<Lens>('user');
  const [state, setState] = useState<CameraState>('starting');
  const [attempt, setAttempt] = useState(0);

  const stop = useCallback(() => {
    for (const track of stream.current?.getTracks() ?? []) track.stop();
    stream.current = null;
    if (video.current) video.current.srcObject = null;
  }, []);

  useEffect(() => {
    let cancelled = false;
    const open = async () => {
      // Browsers hide the camera entirely on plain http.
      if (!window.isSecureContext) return setState('insecure');
      if (!navigator.mediaDevices?.getUserMedia) return setState('missing');
      try {
        const next = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: lens, width: { ideal: 1440 }, height: { ideal: 1920 } },
        });
        // Permission can be granted after the shopper has already left.
        if (cancelled) return next.getTracks().forEach((t) => t.stop());
        stream.current = next;
        if (!video.current) return;
        video.current.srcObject = next;
        await video.current.play().catch(() => {});
        if (!cancelled) setState('live');
      } catch (error) {
        if (!cancelled) setState(REASONS[(error as DOMException).name] ?? 'failed');
      }
    };
    void open();
    return () => {
      cancelled = true;
      stop();
    };
  }, [lens, attempt, stop]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) stop();
      else if (!stream.current) {
        setState('starting');
        setAttempt((n) => n + 1);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [stop]);

  const flip = useCallback(() => {
    setState('starting');
    setLens((l) => (l === 'user' ? 'environment' : 'user'));
  }, []);

  /** One still from the live picture, the way other people see you. */
  const capture = useCallback(async (): Promise<Blob | null> => {
    const v = video.current;
    if (!v || v.videoWidth === 0) return null;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext('2d')?.drawImage(v, 0, 0);
    return new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.94));
  }, []);

  return { video, state, lens, flip, capture };
}
