import { useEffect, useRef } from 'react';
import type { FitPoint } from '@/domain/measurements';
import styles from './AvatarRoom.module.css';
import { onPins } from './pins';

interface PinsProps {
  points: FitPoint[];
  count: number;
  active: FitPoint | null;
  onPick: (point: FitPoint | null) => void;
}

/** Numbered markers that follow the figure without re-rendering React. */
export function PinMarkers({ points, count, active, onPick }: PinsProps) {
  const elements = useRef(new Map<string, HTMLButtonElement>());
  useEffect(
    () =>
      onPins((spots) => {
        for (const [key, element] of elements.current) {
          const spot = spots.get(key);
          if (spot) element.style.transform = `translate(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px)`;
        }
      }),
    [],
  );

  return (
    <div className={styles.pins}>
      {Array.from({ length: count }, (_, side) =>
        points.map((point, i) => {
          const key = `${side}:${point}`;
          return (
            <button
              key={key}
              ref={(el) => {
                if (el) elements.current.set(key, el);
                else elements.current.delete(key);
              }}
              type="button"
              // The numbered list in the panel is the accessible version.
              aria-hidden
              tabIndex={-1}
              data-active={active === point}
              onClick={() => onPick(active === point ? null : point)}
            >
              <span className="numeric">{i + 1}</span>
            </button>
          );
        }),
      )}
    </div>
  );
}
