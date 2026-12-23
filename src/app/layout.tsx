import type { Metadata, Viewport } from 'next';
import { Instrument_Sans, Playfair } from 'next/font/google';
import type { ReactNode } from 'react';
import '@/styles/globals.css';

const accent = Playfair({
  subsets: ['latin'],
  style: ['italic'],
  axes: ['opsz', 'wdth'],
  variable: '--font-playfair',
  display: 'swap',
});
const text = Instrument_Sans({ subsets: ['latin'], axes: ['wdth'], variable: '--font-instrument', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'RackFit Studio', template: '%s | RackFit Studio' },
  description: 'Browse a wardrobe, see a piece on your own photo, and compare how two sizes of it sit on a body like yours.',
  applicationName: 'RackFit Studio',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#f7f5f9',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${accent.variable} ${text.variable}`}>
      <body>{children}</body>
    </html>
  );
}
