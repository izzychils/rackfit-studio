import { Button, Dialog } from '@/components/ui';
import { wardrobe } from '@/content';
import { PLACE_LABEL, placeOf } from '@/domain/catalog/kinds';
import { useOutfit } from '@/features/studio/companions';
import { useStudio } from '@/features/studio/store';

/** A dress takes the place of a top and a bottom. Nothing comes off without asking. */
export function LayerQuestion() {
  const asking = useStudio((s) => s.asking);
  const worn = useStudio((s) => s.worn);
  const outfit = useOutfit();
  if (!asking) return null;
  const { answer } = useStudio.getState();
  const next = wardrobe.find(asking.ids.productId);
  const goes = asking.places.map((place) => {
    const on = outfit.find((s) => placeOf(s.product) === place)?.product;
    const kept = worn[place];
    return (on ?? (kept && wardrobe.find(kept.productId)))?.name ?? `your ${PLACE_LABEL[place].toLowerCase()}`;
  });
  const names = goes.join(' and ');
  return (
    <Dialog
      title={`Put on ${next?.name ?? 'this piece'}?`}
      onClose={() => answer(false)}
      actions={
        <>
          <Button onClick={() => answer(true)}>Yes, swap them</Button>
          <Button tone="secondary" onClick={() => answer(false)}>
            Keep what I have on
          </Button>
        </>
      }
    >
      <p>
        It cannot be worn together with {names}, so {goes.length > 1 ? 'they come' : 'that comes'} off. Everything else stays on.
      </p>
    </Dialog>
  );
}
