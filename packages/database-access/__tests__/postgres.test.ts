import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  clearCachedBubblesPostgresClientsForTests,
  getBubblesPostgresClientOptions,
  getCachedBubblesPostgresClient,
} from '../src/postgres';

const postgresMock = vi.hoisted(() => {
  return vi.fn(
    (
      databaseUrlOrOptions: string | Record<string, boolean | number>,
      options?: Record<string, boolean | number>
    ): {
      databaseUrlOrOptions: string | Record<string, boolean | number>;
      options?: Record<string, boolean | number>;
    } => {
      return {
        databaseUrlOrOptions,
        options,
      };
    }
  );
});

vi.mock('postgres', () => ({
  default: postgresMock,
}));

describe('database access Postgres client helpers', () => {
  beforeEach(() => {
    postgresMock.mockClear();
    clearCachedBubblesPostgresClientsForTests();
  });

  it('passes shared defaults and option overrides to postgres', () => {
    const client = getCachedBubblesPostgresClient({
      appKey: 'studio',
      databaseUrl: 'postgres://example/studio',
      options: {
        idle_timeout: 15,
      },
    });

    expect(client).toEqual({
      databaseUrlOrOptions: 'postgres://example/studio',
      options: {
        prepare: false,
        infer: true,
        idle_timeout: 15,
        connect_timeout: 10,
        max_lifetime: 1800,
      },
    });
    expect(postgresMock).toHaveBeenCalledWith('postgres://example/studio', {
      prepare: false,
      infer: true,
      idle_timeout: 15,
      connect_timeout: 10,
      max_lifetime: 1800,
    });
  });

  it('returns the same cached client for the same app key', () => {
    const firstClient = getCachedBubblesPostgresClient({
      appKey: 'dashboard',
      databaseUrl: 'postgres://example/dashboard',
    });
    const secondClient = getCachedBubblesPostgresClient({
      appKey: 'dashboard',
      databaseUrl: 'postgres://example/dashboard',
    });

    expect(firstClient).toBe(secondClient);
    expect(postgresMock).toHaveBeenCalledTimes(1);
  });

  it('keeps cached clients separated by app key', () => {
    const dashboardClient = getCachedBubblesPostgresClient({
      appKey: 'dashboard',
      databaseUrl: 'postgres://example/dashboard',
    });
    const studioClient = getCachedBubblesPostgresClient({
      appKey: 'studio',
      databaseUrl: 'postgres://example/studio',
    });

    expect(dashboardClient).not.toBe(studioClient);
    expect(postgresMock).toHaveBeenCalledTimes(2);
  });

  it.each(['toString', '__proto__', 'constructor'])(
    'creates and reuses a real client for app key %s',
    (appKey) => {
      const client = getCachedBubblesPostgresClient({ appKey });

      expect(postgresMock).toHaveBeenCalledTimes(1);
      expect(client).toBe(postgresMock.mock.results[0]?.value);
      expect(getCachedBubblesPostgresClient({ appKey })).toBe(client);
      expect(postgresMock).toHaveBeenCalledTimes(1);
    }
  );

  it('preserves existing clients from a pre-reload plain object cache', () => {
    const existing = getCachedBubblesPostgresClient({ appKey: 'studio' });
    Object.assign(globalThis, {
      __bubblesDatabaseAccessPostgresClientCache: { studio: existing },
    });
    const newClient = getCachedBubblesPostgresClient({ appKey: '__proto__' });

    expect(postgresMock).toHaveBeenCalledTimes(2);
    expect(newClient).toBe(postgresMock.mock.results[1]?.value);
    expect(getCachedBubblesPostgresClient({ appKey: 'studio' })).toBe(existing);
    expect(getCachedBubblesPostgresClient({ appKey: '__proto__' })).toBe(
      newClient
    );
    expect(postgresMock).toHaveBeenCalledTimes(2);
  });

  it('keeps Postgres.js env/default URL behavior when no URL is passed', () => {
    const client = getCachedBubblesPostgresClient({
      appKey: 'dashboard',
      databaseUrl: undefined,
    });

    expect(client).toMatchObject({
      databaseUrlOrOptions: {
        prepare: false,
        infer: true,
        idle_timeout: 20,
        connect_timeout: 10,
        max_lifetime: 1800,
      },
    });
    expect(client.options).toBeUndefined();
    expect(postgresMock).toHaveBeenCalledWith({
      prepare: false,
      infer: true,
      idle_timeout: 20,
      connect_timeout: 10,
      max_lifetime: 1800,
    });
  });

  it('exposes the merged option defaults for app-local tests', () => {
    expect(
      getBubblesPostgresClientOptions({
        prepare: true,
        connect_timeout: 3,
      })
    ).toEqual({
      prepare: true,
      infer: true,
      idle_timeout: 20,
      connect_timeout: 3,
      max_lifetime: 1800,
    });
  });

  it('keeps pool limits local to the configured app', () => {
    const limits = {
      max: 2,
      max_pipeline: 1,
      queue_timeout: 3,
      query_timeout: 2,
      cancel_timeout: 1,
    };
    const client = getCachedBubblesPostgresClient({
      appKey: 'published-vault',
      databaseUrl: 'postgres://fixture',
      options: limits,
    });
    expect(client.options).toMatchObject(limits);
    for (const name of Object.keys(limits)) {
      expect(getBubblesPostgresClientOptions()).not.toHaveProperty(name);
    }
  });
});
