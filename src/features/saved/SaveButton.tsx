'use client';

import { useEffect } from 'react';
import { IconButton } from '@/components/ui';
import type { SelectionIds } from '@/domain/catalog/catalog';
import { isSaved, useSavedStore } from './store';

interface SaveButtonProps {
  ids: SelectionIds;
  /** What is being saved, for the button's name. */
  name: string;
  className?: string;
}

export function SaveButton({ ids, name, className }: SaveButtonProps) {
  const { pieces, load, toggle } = useSavedStore();
  useEffect(() => void load(), [load]);
  const saved = isSaved(pieces, ids);
  return (
    <IconButton
      icon="bookmark"
      filled={saved}
      aria-pressed={saved}
      label={saved ? `Remove ${name} from saved` : `Save ${name}`}
      onClick={() => toggle(ids)}
      {...(className && { className })}
    />
  );
}
