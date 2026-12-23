import 'server-only';

import type { DashboardSession } from '@/lib/auth/session';
import type { translationFeature } from '@/lib/project-texts/translation';
import type { UsageMeasurement, UsageReceipt } from '@bubbles/ai/usage';

import { ownerUsageRuntime } from '@/lib/project-texts/access';

import { pricingDate } from '@bubbles/ai/usage';
import { sql } from 'drizzle-orm';

import type { DailyUsage, RecentUsage, UsageHistory } from './history';
import { db } from '@/drizzle/db';

type RequestHeaders = Pick<Headers, 'get'>;

/** Record exactly the allowlisted measurements. A logging failure must never
 * discard a useful result or trigger a second request to the model. */
export async function saveProjectUsage(
  session: DashboardSession,
  headers: RequestHeaders,
  usage: UsageMeasurement,
  feature:
    | 'project-texts'
    | (typeof translationFeature)[keyof typeof translationFeature] = 'project-texts'
): Promise<UsageReceipt> {
  const {
    source,
    model,
    effort,
    outcome,
    input,
    cached,
    write30m,
    write12h,
    output,
    reasoning,
    nanoUsd,
  } = usage;
  let saved = false;
  const runtime = ownerUsageRuntime(session, headers);
  if (runtime === 'local' || (runtime === 'production' && source === 'api')) {
    try {
      const [row] = await db.execute<{ saved: boolean }>(sql`
        insert into private.ai_usage_events (
          owner_id, app, feature, source, model, effort, outcome, input_tokens,
          cached_tokens, write_30m_tokens, write_12h_tokens, output_tokens, reasoning_tokens,
          estimated_nano_usd, price_version
        )
        select b.auth_user_id, 'dashboard', ${feature}, ${source}, ${model}, ${effort},
          ${outcome}, ${input}, ${cached}, ${write30m}, ${write12h}, ${output}, ${reasoning},
          ${nanoUsd}, ${nanoUsd === null ? null : pricingDate}::date
        from private.dashboard_github_bindings b
        join private.dashboard_github_allowlist a using (github_username, email)
        where b.auth_user_id = ${session.user.id}::uuid and a.dashboard_access and a.user_role = 'owner'
        returning true as saved
      `);
      saved = row?.saved === true;
    } catch {
      // Nothing from the SQL or provider error belongs in logs or in the browser.
    }
  }
  return { ...usage, saved };
}

const berlinDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Berlin',
});

/** Aggregation happens in Postgres. Never send account, session or event IDs. */
export async function loadUsageHistory(
  session: DashboardSession,
  headers: RequestHeaders,
  now = new Date()
): Promise<UsageHistory | null> {
  if (!ownerUsageRuntime(session, headers)) return null;
  const today = berlinDate.format(now);
  const scope = sql`owner_id = ${session.user.id}::uuid
    and recorded_at >= ((${today}::date - 89)::timestamp at time zone 'Europe/Berlin')
    and recorded_at < ((${today}::date + 1)::timestamp at time zone 'Europe/Berlin')`;
  const [days, recent] = await Promise.all([
    db.execute<DailyUsage>(sql`
      select (recorded_at at time zone 'Europe/Berlin')::date::text as day,
        app, feature, source, model,
        count(*)::int as requests,
        count(*) filter (where outcome = 'success')::int as successes,
        count(input_tokens)::int as measured,
        count(estimated_nano_usd)::int as priced,
        count(cached_tokens)::int as "cacheReports",
        count(write_30m_tokens + write_12h_tokens)::int as "writeReports",
        count(reasoning_tokens)::int as "reasoningReports",
        sum(input_tokens)::float8 as input, sum(output_tokens)::float8 as output,
        sum(cached_tokens)::float8 as cached,
        sum(write_30m_tokens + write_12h_tokens)::float8 as writes,
        sum(reasoning_tokens)::float8 as reasoning,
        sum(estimated_nano_usd)::float8 as "nanoUsd"
      from private.ai_usage_events where ${scope}
      group by 1,app,feature,source,model order by day desc,app,feature,source,model
    `),
    db.execute<RecentUsage>(sql`
      select (recorded_at at time zone 'Europe/Berlin')::date::text as day,
        to_char(recorded_at at time zone 'Europe/Berlin','HH24:MI') as time,
        app, feature, source, model, effort, outcome, input_tokens as input,
        cached_tokens as cached, write_30m_tokens as "write30m", write_12h_tokens as "write12h",
        output_tokens as output, reasoning_tokens as reasoning, estimated_nano_usd::float8 as "nanoUsd"
      from private.ai_usage_events where ${scope} order by recorded_at desc, id desc limit 12
    `),
  ]);
  return { today, days: Array.from(days), recent: Array.from(recent) };
}
