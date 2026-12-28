'use client';

import { useRouter } from 'next/navigation';
import { useState, type MouseEvent } from 'react';
import { Button, ButtonLink, Dialog } from '@/components/ui';
import { wardrobe } from '@/content';
import type { PieceRef, Worn } from '@/domain/styling/outfit';
import { findLook, leadOf, lookPath, staysWith } from '@/features/studio/look';
import { ownOutfit } from '@/features/studio/persist';

const namesOf = (pieces: readonly PieceRef[]) => {
  const names = pieces.map((p) => wardrobe.find(p.productId)?.name ?? p.productId);
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
};
const piecesOf = (worn: Worn) => Object.values(worn).flatMap((p) => p ?? []);

/** Takes the whole look to the studio. It never mixes with an outfit that is already on, unless somebody asks for that. */
export function WearLook({ lookId }: { lookId: string }) {
  const look = findLook(lookId)!;
  const router = useRouter();
  const [mine, setMine] = useState<Worn | null>(null);
  if (!leadOf(look)) return null;
  const staying = mine ? staysWith(mine, look) : [];

  const press = (e: MouseEvent) => {
    // Opened in another tab, it is only the look. The studio there offers the way back.
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    const outfit = ownOutfit();
    if (!outfit) return;
    e.preventDefault();
    setMine(outfit);
  };

  return (
    <>
      <ButtonLink href={lookPath(look)} icon="figure" onClick={press}>
        Wear it in the studio
      </ButtonLink>
      {mine && (
        <Dialog
          title={`Put on ${look.title}?`}
          onClose={() => setMine(null)}
          actions={
            <>
              <Button onClick={() => router.push(lookPath(look))}>Wear only this look</Button>
              {staying.length > 0 && (
                <Button tone="secondary" onClick={() => router.push(lookPath(look, 'mine'))}>
                  Add it to my outfit
                </Button>
              )}
              <Button tone="ghost" onClick={() => setMine(null)}>
                Not now
              </Button>
            </>
          }
        >
          <p>You already have {namesOf(piecesOf(mine))} on in the studio.</p>
          <p>
            On its own, the look is exactly the {look.pieces.length} pieces on this page. You can put your own outfit back
            afterwards.
          </p>
          {staying.length > 0 && (
            <p>Added to your outfit, it takes the place of the rest and your {namesOf(staying)} stays on.</p>
          )}
        </Dialog>
      )}
    </>
  );
}
