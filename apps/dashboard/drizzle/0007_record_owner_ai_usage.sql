-- Server-only owner telemetry. Never store request or response content, account
-- details, provider identifiers, access tokens or raw error messages here.
create table if not exists private.ai_usage_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  recorded_at timestamptz not null default now(),
  app text not null check (app ~ '^[a-z][a-z0-9-]{0,47}$'),
  feature text not null check (feature ~ '^[a-z][a-z0-9-]{0,63}$'),
  source text not null check (source in ('api', 'chatgpt')),
  model text not null check (model ~ '^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$'),
  effort text not null check (effort in ('default','none','minimal','low','medium','high','xhigh','max')),
  outcome text not null check (outcome in ('success','rejected','incomplete','failed')),
  input_tokens integer check (input_tokens >= 0),
  cached_tokens integer check (cached_tokens >= 0),
  write_30m_tokens integer check (write_30m_tokens >= 0),
  write_12h_tokens integer check (write_12h_tokens >= 0),
  output_tokens integer check (output_tokens >= 0),
  reasoning_tokens integer check (reasoning_tokens between 0 and output_tokens),
  estimated_nano_usd bigint check (estimated_nano_usd >= 0),
  price_version date,
  check ((input_tokens is null) = (output_tokens is null)),
  check (input_tokens is not null or
    num_nonnulls(cached_tokens,write_30m_tokens,write_12h_tokens,reasoning_tokens,estimated_nano_usd) = 0),
  check (coalesce(cached_tokens,0)::bigint + coalesce(write_30m_tokens,0) +
    coalesce(write_12h_tokens,0) <= input_tokens),
  check ((estimated_nano_usd is null) = (price_version is null))
);
--> statement-breakpoint
alter table private.ai_usage_events enable row level security;
--> statement-breakpoint
-- No Data API policies. Only the trusted Dashboard server may read or write.
revoke all on table private.ai_usage_events
  from public, anon, authenticated, service_role, supabase_auth_admin;
--> statement-breakpoint
create index if not exists ai_usage_owner_time_idx
  on private.ai_usage_events (owner_id, recorded_at desc);
