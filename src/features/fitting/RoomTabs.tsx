import { Segments } from '@/components/ui';
import { useStudio, type Room } from '@/features/studio/store';

/** Avatar or photo. Both rooms keep the piece, colour and size. */
export function RoomTabs() {
  const room = useStudio((s) => s.room);
  const enterRoom = useStudio((s) => s.enterRoom);
  const options: readonly { value: Room; label: string }[] = [
    { value: 'avatar', label: 'On the avatar' },
    { value: 'photo', label: 'On my photo' },
  ];
  return <Segments name="room" legend="Fitting room" options={options} value={room} onChange={enterRoom} />;
}
