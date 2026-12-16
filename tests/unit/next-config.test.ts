import { networkInterfaces } from 'node:os';
import { afterEach, describe, expect, it, vi } from 'vitest';

const load = async (mode: string) => {
  vi.resetModules();
  vi.stubEnv('NODE_ENV', mode);
  return (await import('../../next.config')).default;
};

describe('development addresses', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('trusts every address this computer answers on', async () => {
    const { allowedDevOrigins = [] } = await load('development');
    const own = Object.values(networkInterfaces()).flatMap((l) => l ?? []);
    expect(allowedDevOrigins).toContain('127.0.0.1');
    for (const { address, family } of own) if (family === 'IPv4') expect(allowedDevOrigins).toContain(address);
  });

  it('adds nothing in production', async () => {
    expect(await load('production')).not.toHaveProperty('allowedDevOrigins');
  });
});
