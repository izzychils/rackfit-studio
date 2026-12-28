import { SKIN_TONES, type AvatarProfile } from '@/domain/avatar/profile';
import type { Selection } from '@/domain/catalog/catalog';
import type { Colorway, Product } from '@/domain/catalog/schema';
import { displayPath } from '@/content/manifest';
import { WEAVES } from '@/three/fabrics/weaves';
import { dressing, placedAt } from '@/three/figure/dressing';
import { avatarPath } from '@/three/figure/paths';
import { ATTACHMENTS, heldScale, stanceOf, type Point } from '@/three/garment/attachments';
import { lightOf, mixLight, SLOT_POLISH, SLOTS, slotLight, slotSurface } from '@/three/materials/slots';
import type { Coat, Model } from './types';

const HERE = { position: [0, 0, 0], scale: [1, 1, 1], yaw: 0 } as const;

/** What a garment is made of in one colour, part by part. */
function coatsOf({ asset: { finish } }: Product, colorway: Colorway): Record<string, Coat> {
  return Object.fromEntries(
    SLOTS.map((slot) => {
      const weave = WEAVES[slotSurface(slot, finish)];
      const polish = SLOT_POLISH[slot];
      return [
        slot,
        {
          color: slotLight(slot, colorway, finish),
          roughness: polish?.roughness ?? weave.roughness,
          sheen: weave.sheen,
          metal: (polish?.metalness ?? 0) > 0.5,
        },
      ];
    }),
  );
}

/** A dressed figure, as the models it is drawn from. What is outermost comes first, so less is drawn twice. */
export function figureModels(profile: AvatarProfile, outfit: readonly Selection[], print?: string): Model[] {
  const look = dressing(profile, outfit);
  const { lift, stature, influences, tucks, overlap, shod } = look;
  const raised = ({ position: [x, y, z], scale }: { position: Point; scale: Point }) => ({
    position: [x, y + lift, z] as const,
    scale,
    yaw: 0,
  });
  const tone = lightOf((SKIN_TONES.find((t) => t.id === profile.skinToneId) ?? SKIN_TONES[2]).hex);
  const deeper = [tone[0] * 0.62, tone[1] * 0.62, tone[2] * 0.62] as const;
  const stance = stanceOf(profile, lift);
  const size = heldScale(profile);

  const held = look.held.flatMap(({ selection: { product, colorway }, giveWay }) =>
    (ATTACHMENTS[product.asset.kind] ?? []).map((attachment): Model => ({
      path: displayPath(product),
      coats: coatsOf(product, colorway),
      shapes: {},
      at: { position: [0, 0, 0], scale: [attachment.mirrored ? -size : size, size, size], yaw: attachment.yaw ?? 0 },
      held: { path: avatarPath(profile.presetId), attachment, stance },
      under: { depth: giveWay },
    })),
  );
  const outward = ['outer', 'whole', 'upper', 'lower'];
  const draped = [...look.draped]
    .sort((a, b) => outward.indexOf(a.place) - outward.indexOf(b.place))
    .map((piece): Model => {
      const { selection, path, shapes, under, place } = piece;
      return {
        path,
        coats: coatsOf(selection.product, selection.colorway),
        shapes,
        at: raised(placedAt(profile, piece)),
        ...(under && { under }),
        ...(place === 'upper' && print !== undefined && { print }),
      };
    });
  const mannequin: Model = {
    path: avatarPath(profile.presetId),
    coats: { body: { color: tone, roughness: 0.46, sheen: 0, metal: false } },
    shapes: { ...influences, ...tucks },
    at: raised({ position: [0, 0, 0], scale: [1, stature, 1] }),
    skin: {
      layer: mixLight(deeper, lightOf('#4b4450'), 0.18),
      covered: overlap === undefined ? null : [overlap - 0.18, overlap + 0.07],
      shod,
    },
  };
  return [...draped, ...held, mannequin];
}

/** One piece on its own, the way it hangs on the rail or stands on the shelf. */
export function pieceModels(product: Product, colorway: Colorway, print?: string): Model[] {
  const model: Model = {
    path: displayPath(product),
    coats: coatsOf(product, colorway),
    shapes: {},
    at: HERE,
    ...(print !== undefined && { print }),
  };
  if (product.asset.kind !== 'shoe') return [model];
  return [
    { ...model, at: { position: [0.062, 0, 0.02], scale: [1, 1, 1], yaw: 0 } },
    { ...model, at: { position: [-0.062, 0, -0.02], scale: [-1, 1, 1], yaw: 0 } },
  ];
}
