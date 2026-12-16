import Image from 'next/image';
import Link from 'next/link';
import { Reveal } from '@/components/motion/Reveal';
import { Icon, type IconName } from '@/components/ui';
import styles from './Rooms.module.css';

const ROOMS: readonly { title: string; text: string; href: string; link: string; icon: IconName; tone: string; image: string }[] =
  [
    {
      title: 'The rail',
      text: 'Pull it along and every piece swings. Tap one to turn it round, tap again to open it.',
      href: '/studio',
      link: 'Browse the rail',
      icon: 'rack',
      tone: '#dcd3ee',
      image: '/assets/garments/atlas-varsity.forest.png',
    },
    {
      title: 'The fitting room',
      text: 'Set a mannequin to your chest, waist and hip. Then watch an M and an XXL hang on the same body.',
      href: '/studio?item=halo-bomber&room=avatar',
      link: 'Compare two sizes',
      icon: 'figure',
      tone: '#d7e8dd',
      image: '/assets/garments/lumen-pleat-skirt.champagne.png',
    },
    {
      title: 'The mirror',
      text: 'Use one photo to see how a colour and shape look on you. It is a picture, not a measurement, and it says so.',
      href: '/studio?item=field-overshirt&room=photo',
      link: 'Try it on a photo',
      icon: 'camera',
      tone: '#f0dccf',
      image: '/assets/garments/cove-camp-shirt.coral.png',
    },
  ];

export function Rooms() {
  return (
    <Reveal each="article" className={styles.rooms}>
      {ROOMS.map((room) => (
        <article key={room.title} className={styles.room} style={{ background: room.tone }}>
          <span className={styles.icon}>
            <Icon name={room.icon} size={22} />
          </span>
          <h3 className="display">{room.title}</h3>
          <p>{room.text}</p>
          <Link href={room.href}>
            {room.link}
            <Icon name="arrow" size={18} />
          </Link>
          <Image src={room.image} alt="" width={520} height={520} />
        </article>
      ))}
    </Reveal>
  );
}
