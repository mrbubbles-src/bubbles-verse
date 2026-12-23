import { describe, expect, it } from 'vitest';

import { applicationStage } from '../src/environment';

describe('data environments', () => {
  const local = { NODE_ENV: 'development' };
  const hosted = {
    NODE_ENV: 'production',
    VERCEL: '1',
    VERCEL_ENV: 'production',
  };
  it('uses the dev namespace only on an unhosted dev server', () => {
    expect(applicationStage(local)).toBe('development');
    for (const key of [
      'VERCEL',
      'VERCEL_ENV',
      'VERCEL_URL',
      'VERCEL_TARGET_ENV',
    ]) {
      expect(applicationStage({ ...local, [key]: 'preview' })).toBeNull();
    }
  });
  it('requires a real production deployment', () => {
    expect(applicationStage(hosted)).toBe('production');
    expect(
      applicationStage({ ...hosted, VERCEL_TARGET_ENV: 'production' })
    ).toBe('production');
    for (const env of [
      {},
      { NODE_ENV: 'test' },
      { NODE_ENV: 'production' },
      { ...hosted, VERCEL: undefined },
      { ...hosted, VERCEL_ENV: 'preview' },
      { ...hosted, VERCEL_TARGET_ENV: 'staging' },
      { ...hosted, NODE_ENV: 'development' },
    ]) {
      expect(applicationStage(env)).toBeNull();
    }
  });
});
