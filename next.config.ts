import { networkInterfaces } from 'node:os';
import type { NextConfig } from 'next';
import { API, apiOrigin } from './src/config/api';

const development = process.env.NODE_ENV === 'development';

/**
 * This computer's own addresses. Next.js only trusts "localhost" in development
 * and never starts the page anywhere else, which leaves 127.0.0.1 and a phone
 * on the same Wi-Fi with a blank rack and buttons that do nothing.
 */
const ownAddresses = () =>
  Object.values(networkInterfaces()).flatMap((list) => (list ?? []).filter((a) => a.family === 'IPv4').map((a) => a.address));

const contentSecurityPolicy = [
  "default-src 'self'",
  // Next.js inlines its bootstrap script. The mesh decoder is WebAssembly.
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${development ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  // Garment pictures and finished designs live on Cloudinary.
  "img-src 'self' blob: data: https://res.cloudinary.com",
  "media-src 'self' blob:",
  "font-src 'self'",
  // A design is printed on the 3D tee from the same pictures.
  "connect-src 'self' blob: data: https://res.cloudinary.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const config: NextConfig = {
  // tools/assets/stills.ts builds apart from an open dev server.
  distDir: process.env['NEXT_DIST_DIR'] ?? '.next',
  poweredByHeader: false,
  ...(development && { allowedDevOrigins: ownAddresses() }),
  reactStrictMode: true,
  // The shop's own garment pictures.
  images: { remotePatterns: [new URL('https://res.cloudinary.com/**')] },
  // Starting a try-on uploads two pictures, which can outlast the usual 30 seconds.
  experimental: { proxyTimeout: 90_000 },
  /**
   * Every /api/v1 request is passed on to the RackFit API. The browser only ever
   * talks to this site, so the session cookies stay put and there is nothing to
   * allow in CORS.
   */
  async rewrites() {
    return [{ source: `${API}/:path*`, destination: `${apiOrigin()}${API}/:path*` }];
  },
  // The studio used to be the home page. Links people saved still open it.
  async redirects() {
    return ['item', 'rail'].map((key) => ({
      source: '/',
      has: [{ type: 'query' as const, key }],
      destination: '/studio',
      permanent: false,
    }));
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: contentSecurityPolicy },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(), payment=()' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
        ],
      },
      {
        // File names contain a content hash, so a changed asset is a new URL.
        source: '/assets/3d/:file*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ];
  },
};

export default config;
