import styles from './Swatches.module.css';

interface SwatchesProps {
  colors: readonly { id: string; label: string; hex: string }[];
}

/** Colours a piece comes in, for a card. To pick one, use ColorPicker. */
export function Swatches({ colors }: SwatchesProps) {
  return (
    <ul className={styles.row} aria-label="Colours">
      {colors.map((c) => (
        <li key={c.id} style={{ background: c.hex }}>
          <span className="sr-only">{c.label}</span>
        </li>
      ))}
    </ul>
  );
}
