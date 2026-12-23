import { useFrame, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useRef } from 'react';
import { useModel } from '../garment/loader';
import { isPreparing } from './use-compiled';

interface ReadyProps {
  /** Every model the scene cannot be shown without. */
  paths: readonly string[];
  onReady: () => void;
}

/** Says when a scene has loaded and been drawn, so the photograph over it can go. */
export function Ready({ paths, onReady }: ReadyProps) {
  return (
    <Suspense fallback={null}>
      {paths.map((path) => (
        <Loaded key={path} path={path} />
      ))}
      <Drawn onReady={onReady} />
    </Suspense>
  );
}

function Loaded({ path }: { path: string }) {
  useModel(path);
  return null;
}

/** The first frame uploads everything. The one after it is sure to show it. */
function Drawn({ onReady }: { onReady: () => void }) {
  const invalidate = useThree((s) => s.invalidate);
  const frames = useRef(0);
  // The scene may have drawn itself already and gone quiet, so ask for the first frame.
  useEffect(() => invalidate(), [invalidate]);
  useFrame(({ scene }) => {
    // Whatever is still being prepared asks for a frame of its own when it is done.
    if (frames.current > 2 || isPreparing(scene)) return;
    frames.current++;
    if (frames.current === 3) onReady();
    else invalidate();
  });
  return null;
}
