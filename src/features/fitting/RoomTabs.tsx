import { Segments } from '@/components/controls';
import type { Product } from '@/domain/catalog/schema';
import { useStudio, type Room } from '@/features/studio/store';

/** Avatar or photo. Both rooms keep the piece, colour and size. */
export function RoomTabs({ product }: { product: Product }) {
  const room = useStudio((s) => s.room);
  const enterRoom = useStudio((s) => s.enterRoom);
  if (!product.modes.includes('photo')) return null;
  const options: readonly { value: Room; label: string }[] = [
    { value: 'avatar', label: 'On the avatar' },
    { value: 'photo', label: 'On my photo' },
  ];
  return <Segments name="room" legend="Fitting room" options={options} value={room} onChange={enterRoom} />;
}
