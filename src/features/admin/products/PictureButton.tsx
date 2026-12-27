import { useRef, useState } from 'react';
import { Button } from '@/components/ui';
import { garmentProblem, GARMENT_TYPES } from './garment-file';

interface PictureButtonProps {
  /** Said by screen readers, e.g. "Garment picture for Lilac". */
  label: string;
  has: boolean;
  busy: boolean;
  /** What the picture is for, e.g. "try-on picture". */
  what: string;
  onPick: (file: File) => void;
  onProblem: (problem: string) => void;
}

/** Picks a file, and checks it before ten megabytes are sent for nothing. */
export function PictureButton({ label, has, busy, what, onPick, onProblem }: PictureButtonProps) {
  const input = useRef<HTMLInputElement>(null);
  const [checking, setChecking] = useState(false);
  const pick = async (file: File) => {
    setChecking(true);
    const problem = await garmentProblem(file);
    setChecking(false);
    if (problem) onProblem(problem);
    else onPick(file);
  };
  return (
    <>
      <Button tone="secondary" size="small" icon="upload" disabled={busy || checking} onClick={() => input.current?.click()}>
        {has ? `Replace ${what}` : `Add ${what}`}
      </Button>
      <input
        ref={input}
        type="file"
        accept={GARMENT_TYPES}
        className="sr-only"
        tabIndex={-1}
        aria-label={label}
        onChange={(e) => {
          const chosen = e.currentTarget.files?.[0];
          e.currentTarget.value = '';
          if (chosen) void pick(chosen);
        }}
      />
    </>
  );
}
