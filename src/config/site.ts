/** Names, links and copy shared by the header, footer and page metadata. */
export const SITE = {
  name: 'RackFit',
  title: 'RackFit Studio',
  description: 'Browse a moving wardrobe, try pieces on a mannequin cut to your measurements, and see two sizes side by side.',
} as const;

export interface NavItem {
  label: string;
  href: string;
}

export const MAIN_NAV: readonly NavItem[] = [
  { label: 'Studio', href: '/studio' },
  { label: 'Shop', href: '/shop' },
  { label: 'Lookbook', href: '/lookbook' },
  { label: 'Design', href: '/design' },
  { label: 'How it works', href: '/how-it-works' },
];

export const FOOTER_NAV: readonly { title: string; items: readonly NavItem[] }[] = [
  {
    title: 'Try',
    items: [
      { label: 'Open the studio', href: '/studio' },
      { label: 'Design a tee', href: '/design' },
      { label: 'Lookbook', href: '/lookbook' },
      { label: 'Your designs', href: '/my-designs' },
    ],
  },
  {
    title: 'Shop',
    items: [
      { label: 'Tops', href: '/shop?category=tops' },
      { label: 'Bottoms', href: '/shop?category=bottoms' },
      { label: 'Shoes', href: '/shop?category=shoes' },
      { label: 'Accessories', href: '/shop?category=accessories' },
      { label: 'Your orders', href: '/orders' },
    ],
  },
  {
    title: 'RackFit',
    items: [
      { label: 'How it works', href: '/how-it-works' },
      { label: 'About', href: '/about' },
      { label: 'For shops', href: '/for-shops' },
      { label: 'Help', href: '/help' },
      { label: 'Privacy', href: '/privacy' },
      { label: 'Staff sign-in', href: '/admin' },
    ],
  },
];
