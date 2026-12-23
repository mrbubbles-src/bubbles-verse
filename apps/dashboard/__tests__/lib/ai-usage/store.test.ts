// @vitest-environment node

import type { DashboardSession } from '@/lib/auth/session';

import { loadUsageHistory, saveProjectUsage } from '@/lib/ai-usage/store';

import { measureUsage } from '@bubbles/ai/usage';
import { PgDialect } from 'drizzle-orm/pg-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const execute = vi.hoisted(() => vi.fn());
vi.mock('@/drizzle/db', () => ({ db: { execute } }));

const id = 'd2671186-29f1-4e51-98fb-c08f5b77d058';
const headers = new Headers({ host: 'dashboard.example.org' });
const session = {
  user: { id },
  accessEntry: { userRole: 'owner', dashboardAccess: true },
} as DashboardSession;
const usage = measureUsage({ source: 'api', model: 'gpt-6-luna' }, 'success', {
  usage: {
    input_tokens: 1000,
    output_tokens: 500,
    input_tokens_details: { cached_tokens: 0 },
  },
});
const dialect = new PgDialect();
beforeEach(() => {
  execute.mockReset();
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://dashboard.example.org');
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('VERCEL_ENV', 'production');
  vi.stubEnv('VERCEL_TARGET_ENV', undefined);
  vi.stubEnv('DASHBOARD_AI_OWNER_ID', id);
  vi.stubEnv('DASHBOARD_OPENAI_API_KEY', undefined);
});
afterEach(() => vi.unstubAllEnvs());

describe('private AI usage storage', () => {
  it('only writes explicit metrics bound to the active owner', async () => {
    execute.mockResolvedValue([{ saved: true }]);
    const input = {
      ...usage,
      title: 'never the title',
      notes: 'never the notes',
      prompt: 'never the prompt',
      id: 'never the response id',
    };
    const res = await saveProjectUsage(session, headers, input);
    expect(res.saved).toBe(true);
    expect(execute).toHaveBeenCalledTimes(1);
    const query = dialect.sqlToQuery(execute.mock.calls[0]![0]);
    expect(query.sql).toContain('private.ai_usage_events');
    expect(query.sql).toContain("a.user_role = 'owner'");
    expect(query.params).toEqual([
      'project-texts',
      'api',
      'gpt-6-luna',
      'default',
      'success',
      1000,
      0,
      0,
      0,
      500,
      null,
      350000,
      '2026-12-22',
      id,
    ]);
    expect(JSON.stringify(query)).not.toContain('never');
  });
  it('returns a warning instead of retrying when storage fails or owner has been revoked', async () => {
    execute
      .mockRejectedValueOnce(new Error('secret'))
      .mockResolvedValueOnce([]);
    for (let i = 0; i < 2; i++)
      expect(await saveProjectUsage(session, headers, usage)).toEqual({
        ...usage,
        saved: false,
      });
    expect(execute).toHaveBeenCalledTimes(2);
  });
  it('scopes both reads to the owner, even without a key, and handles Berlin dates', async () => {
    execute.mockResolvedValue([]);
    const report = await loadUsageHistory(
      session,
      headers,
      new Date('2026-07-17T22:01:00Z')
    );
    expect(report).toEqual({ today: '2026-07-18', days: [], recent: [] });
    expect(execute).toHaveBeenCalledTimes(2);
    for (const [q] of execute.mock.calls) {
      const params = dialect.sqlToQuery(q);
      expect(params.params).toEqual([id, '2026-07-18', '2026-07-18']);
      expect(params.sql).toContain('owner_id =');
      expect(params.sql).not.toContain('select *');
    }
  });
  it('does not access history for a second owner, an editor, nonproduction hosts or a mismatched source', async () => {
    for (const denied of [
      { ...session, user: { id: 'da77cf5a-0346-4d83-b35b-d974bb76551c' } },
      {
        ...session,
        accessEntry: { userRole: 'editor', dashboardAccess: true },
      },
      {
        ...session,
        accessEntry: { userRole: 'owner', dashboardAccess: false },
      },
    ]) {
      expect(
        await loadUsageHistory(denied as DashboardSession, headers)
      ).toBeNull();
      expect(
        (await saveProjectUsage(denied as DashboardSession, headers, usage))
          .saved
      ).toBe(false);
    }
    expect(
      (
        await saveProjectUsage(session, headers, {
          ...usage,
          source: 'chatgpt',
        })
      ).saved
    ).toBe(false);
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect(await loadUsageHistory(session, headers)).toBeNull();
    expect(execute).not.toHaveBeenCalled();
  });
});
