-- Minimal stand-in for the Auth relations and functions used by the migrations.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create role supabase_auth_admin nologin;

-- The original installation predates opt-in Data API grants. Migrations 0005
-- and 0009 preserve existing reader grants. 0011 removes client writes.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;

create schema auth;
create table auth.users (
  id uuid primary key,
  email text,
  email_confirmed_at timestamptz,
  deleted_at timestamptz,
  banned_until timestamptz,
  is_anonymous boolean not null default false,
  raw_app_meta_data jsonb
);
create table auth.identities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  provider text,
  provider_id text,
  identity_data jsonb
);
create table auth.sessions (id uuid primary key, user_id uuid, not_after timestamptz);
create table auth.mfa_amr_claims (session_id uuid, authentication_method text);
create function auth.jwt() returns jsonb language sql stable as $$
  select nullif(current_setting('request.jwt.claims', true),'')::jsonb
$$;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(auth.jwt()->>'sub','')::uuid
$$;
grant usage on schema auth to authenticated, anon, supabase_auth_admin;
grant select on all tables in schema auth to supabase_auth_admin;
