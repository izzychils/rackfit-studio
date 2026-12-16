import { useEffect, useRef, useState } from 'react';
import { Button, RoundButton } from '@/components/controls';
import styles from './CameraCapture.module.css';
import { FRAME_ADVICE, judgeFrame, toGrey, type FrameQuality } from './frame-quality';
import { useCamera } from './use-camera';

interface CameraCaptureProps {
  onCapture: (photo: Blob) => void;
  onClose: () => void;
}

const PROBLEM = {
  denied: 'The camera is blocked for this site. Allow it in your browser’s settings, or upload a photo instead.',
  missing: 'No camera was found on this device. Upload a photo instead.',
  insecure: 'Browsers only allow the camera on a secure (https) address. Upload a photo instead.',
  failed: 'The camera did not start. Another app may be using it. Try again, or upload a photo.',
} as const;

/** Head and body outline, cut out of a dark overlay. */
const OUTLINE =
  'M50 11c8 0 13 6.500 13 15.500 0 7-3.500 12.700-7.500 15.200v4.300c2 4 9.500 5.500 16.500 8.500 9 4 12.500 11 14 21L92 136H8l6-60.500c1.500-10 5-17 14-21 7-3 14.500-4.500 16.500-8.500v-4.300c-4-2.500-7.500-8.200-7.500-15.200C37 17.500 42 11 50 11z';

export function CameraCapture({ onCapture, onClose }: CameraCaptureProps) {
  const { video, state, lens, flip, capture } = useCamera();
  const [quality, setQuality] = useState<FrameQuality | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const live = state === 'live';

  // Look at a thumbnail a few times a second. It never leaves this function.
  useEffect(() => {
    if (!live) return;
    const canvas = document.createElement('canvas');
    canvas.width = 48;
    canvas.height = 64;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    let previous: Uint8Array | null = null;
    const timer = setInterval(() => {
      if (!context || !video.current || video.current.videoWidth === 0) return;
      context.drawImage(video.current, 0, 0, 48, 64);
      const grey = toGrey(context.getImageData(0, 0, 48, 64).data);
      setQuality(judgeFrame(grey, previous));
      previous = grey;
    }, 350);
    return () => clearInterval(timer);
  }, [live, video]);

  const finish = useRef(onCapture);
  useEffect(() => {
    finish.current = onCapture;
  }, [onCapture]);
  useEffect(() => {
    if (count === null) return;
    const timer = setTimeout(
      () => {
        if (count > 1) return setCount(count - 1);
        setCount(null);
        void capture().then((photo) => photo && finish.current(photo));
      },
      count === 0 ? 0 : 1000,
    );
    return () => clearTimeout(timer);
  }, [count, capture]);

  if (state === 'denied' || state === 'missing' || state === 'insecure' || state === 'failed') {
    return (
      <div className={styles.problem} role="alert">
        <p>{PROBLEM[state]}</p>
        <Button tone="secondary" onClick={onClose}>
          Choose another way
        </Button>
      </div>
    );
  }

  return (
    <div className={styles.camera}>
      <div className={styles.view}>
        <video ref={video} playsInline muted autoPlay data-mirrored={lens === 'user'} aria-label="Camera preview" />
        <svg className={styles.mask} viewBox="0 0 100 133.300" preserveAspectRatio="xMidYMid slice" aria-hidden>
          <path fillRule="evenodd" d={`M-100-100H200V250H-100z ${OUTLINE}`} fill="rgb(20 15 26 / 0.62)" />
          <path d={OUTLINE} fill="none" stroke="#fff" strokeWidth="0.5" strokeOpacity="0.85" />
        </svg>
        {count !== null && (
          <p className={styles.count} role="timer" aria-live="assertive">
            {count}
          </p>
        )}
        <p className={styles.advice} role="status" data-good={quality === 'good'}>
          {live ? (quality ? FRAME_ADVICE[quality] : 'Fit your head and shoulders in the outline') : 'Starting the camera'}
        </p>
        <div className={styles.close}>
          <RoundButton icon="close" label="Close the camera" onClick={onClose} />
        </div>
        <div className={styles.flip}>
          <RoundButton icon="flip" label={lens === 'user' ? 'Use the rear camera' : 'Use the front camera'} onClick={flip} />
        </div>
      </div>
      <p className={styles.note}>One adult, facing the camera. The live picture stays on this device.</p>
      <Button icon="camera" disabled={!live || count !== null} onClick={() => setCount(3)}>
        {count === null ? 'Take it in 3 seconds' : 'Hold still'}
      </Button>
    </div>
  );
}
