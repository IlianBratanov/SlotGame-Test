import { describe, it, expect } from 'vitest';
import { createFakeServer } from './fakeServer';
import { withFailures } from './withFailures';

describe('withFailures', () => {
  it('fails only the listed spins (1-based) and passes the rest through', async () => {
    const server = withFailures(createFakeServer({ latencyMs: 0 }), [2]);
    await expect(server.spin(1)).resolves.toBeTruthy();
    await expect(server.spin(1)).rejects.toThrow('DEBUG_FAILURE');
    await expect(server.spin(1)).resolves.toBeTruthy();
  });

  it('does not touch the server state when it fails a spin', async () => {
    const server = withFailures(createFakeServer({ startBalance: 50, latencyMs: 0 }), [1]);
    await expect(server.spin(5)).rejects.toThrow();
    expect(await server.init()).toEqual({ balance: 50 });
  });
});
