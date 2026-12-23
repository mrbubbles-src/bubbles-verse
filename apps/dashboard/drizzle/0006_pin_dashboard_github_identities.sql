-- An invitation may be disabled and re-enabled, but never silently transferred.
-- Only deleting the invitation releases its binding. Deleting an Auth user alone
-- must not allow a recycled name or email to claim an existing invitation.
create table if not exists private.dashboard_github_bindings (
  auth_user_id uuid primary key,
  github_provider_id text unique not null check (github_provider_id ~ '^[1-9][0-9]*$'),
  github_username text not null,
  email text not null,
  unique (github_username, email),
  foreign key (github_username, email)
    references private.dashboard_github_allowlist (github_username, email) on delete cascade
);
--> statement-breakpoint
alter table private.dashboard_github_bindings enable row level security;
--> statement-breakpoint
revoke all on table private.dashboard_github_bindings
  from public, anon, authenticated, service_role, supabase_auth_admin;
--> statement-breakpoint

-- Only the trusted backend can inspect candidates. A null session is reserved
-- for migrating existing accounts. All interactive entry points below are strict.
create or replace function private.dashboard_verified_github(p_user uuid, p_session uuid)
returns table (github_username text, email text, github_provider_id text, user_role text)
language sql stable security invoker set search_path = ''
as $$
  select a.github_username, a.email, i.provider_id, a.user_role
  from auth.users u
  join auth.identities i on i.user_id = u.id and i.provider = 'github'
  join private.dashboard_github_allowlist a
    on a.github_username = lower(i.identity_data ->> 'user_name')
    and a.email = lower(i.identity_data ->> 'email')
    and a.email = lower(u.email)
  where u.id = p_user
    and u.email_confirmed_at is not null
    and u.deleted_at is null and not u.is_anonymous
    and (u.banned_until is null or u.banned_until <= now())
    and u.raw_app_meta_data ->> 'provider' = 'github'
    and i.identity_data ->> 'email_verified' = 'true'
    and i.provider_id ~ '^[1-9][0-9]*$'
    and i.provider_id = i.identity_data ->> 'sub'
    and not exists (
      select 1 from auth.identities other
      where other.user_id = u.id and other.id <> i.id
    )
    and a.dashboard_access and a.user_role in ('owner', 'editor', 'guest_author')
    and (p_session is null or exists (
      select 1 from auth.sessions s
      join auth.mfa_amr_claims m on m.session_id = s.id and m.authentication_method = 'oauth'
      where s.id = p_session and s.user_id = u.id
        and (s.not_after is null or s.not_after > now())
    ));
$$;
--> statement-breakpoint
revoke all on function private.dashboard_verified_github(uuid, uuid)
  from public, anon, authenticated, service_role, supabase_auth_admin;
--> statement-breakpoint

-- Backfill only active, verified accounts. Never overwrite an earlier binding.
insert into private.dashboard_github_bindings (auth_user_id, github_provider_id, github_username, email)
select u.id, v.github_provider_id, v.github_username, v.email
from auth.users u
cross join lateral private.dashboard_verified_github(u.id, null) v
on conflict do nothing;
--> statement-breakpoint

-- Called by the server after a successful GitHub PKCE exchange. A missing
-- invitation or a conflicting identifier can never replace an existing link.
create or replace function private.bind_dashboard_github(p_user uuid, p_session uuid)
returns boolean language sql volatile strict security invoker set search_path = ''
as $$
  with inserted as (
    insert into private.dashboard_github_bindings (auth_user_id, github_provider_id, github_username, email)
    select p_user, v.github_provider_id, v.github_username, v.email
    from private.dashboard_verified_github(p_user, p_session) v
    on conflict do nothing
    returning 1
  )
  select exists (select 1 from inserted);
$$;
--> statement-breakpoint
revoke all on function private.bind_dashboard_github(uuid, uuid)
  from public, anon, authenticated, service_role, supabase_auth_admin;
--> statement-breakpoint

-- One decision for the server, access-token hook and RLS. Auth has no table
-- access to bindings. Expose just this restricted lookup in the private schema.
create or replace function private.dashboard_bound_login(p_user uuid, p_session uuid)
returns table (github_username text, email text, github_provider_id text, user_role text)
language sql stable strict security definer set search_path = ''
as $$
  select v.* from private.dashboard_verified_github(p_user, p_session) v
  join private.dashboard_github_bindings b
    on b.auth_user_id = p_user and b.github_provider_id = v.github_provider_id
    and b.github_username = v.github_username and b.email = v.email;
$$;
--> statement-breakpoint
revoke all on function private.dashboard_bound_login(uuid, uuid)
  from public, anon, authenticated, service_role;
--> statement-breakpoint
grant usage on schema private to supabase_auth_admin;
--> statement-breakpoint
grant execute on function private.dashboard_bound_login(uuid, uuid) to supabase_auth_admin;
--> statement-breakpoint

-- This pre-signup filter cannot grant a role. The callback requires the
-- persisted identity and the verified OAuth session before binding.
create or replace function private.dashboard_invitation_pending(p_login text, p_email text)
returns boolean language sql stable strict security definer set search_path = ''
as $$
  select exists (
    select 1 from private.dashboard_github_allowlist a
    where a.github_username = p_login and a.email = p_email and a.dashboard_access
      and not exists (
        select 1 from private.dashboard_github_bindings b
        where b.github_username = a.github_username and b.email = a.email
      )
  );
$$;
--> statement-breakpoint
revoke all on function private.dashboard_invitation_pending(text, text)
  from public, anon, authenticated, service_role;
--> statement-breakpoint
grant execute on function private.dashboard_invitation_pending(text, text) to supabase_auth_admin;
--> statement-breakpoint
create or replace function public.dashboard_before_user_created(event jsonb)
returns jsonb language sql stable security invoker set search_path = ''
as $$
  select case when event #>> '{user,app_metadata,provider}' = 'github'
    and event #>> '{user,user_metadata,email_verified}' = 'true'
    and private.dashboard_invitation_pending(
      lower(coalesce(event #>> '{user,user_metadata,user_name}',
        event #>> '{user,user_metadata,preferred_username}', event #>> '{user,user_metadata,login}')),
      lower(event #>> '{user,email}')
    )
    then '{}'::jsonb
    else jsonb_build_object('error', jsonb_build_object(
      'http_code', 403, 'message', 'Dieser Login ist nicht erlaubt.'
    )) end;
$$;
--> statement-breakpoint
create or replace function public.dashboard_custom_access_token_hook(event jsonb)
returns jsonb language plpgsql stable security invoker set search_path = ''
as $$
declare
  original_claims jsonb := event -> 'claims';
  new_claims jsonb := '{}'::jsonb;
  claim text;
  resolved_role text;
  uuid_pattern constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if event ->> 'user_id' = original_claims ->> 'sub'
    and original_claims ->> 'sub' ~* uuid_pattern
    and original_claims ->> 'session_id' ~* uuid_pattern
    and original_claims ->> 'role' = 'authenticated'
    and original_claims ->> 'is_anonymous' = 'false' then
    select l.user_role into resolved_role
    from private.dashboard_bound_login(
      (original_claims ->> 'sub')::uuid, (original_claims ->> 'session_id')::uuid
    ) l where l.email = lower(original_claims ->> 'email');
  end if;

  foreach claim in array array['iss','aud','exp','iat','sub','role','aal','session_id','email','phone','is_anonymous']
  loop
    if original_claims ? claim then
      new_claims := jsonb_set(new_claims, array[claim], original_claims -> claim);
    end if;
  end loop;
  return jsonb_build_object('claims', new_claims || jsonb_build_object(
    'dashboard_access', resolved_role is not null, 'user_role', coalesce(resolved_role, 'user')
  ));
end;
$$;
--> statement-breakpoint
revoke all on function public.dashboard_before_user_created(jsonb),
  public.dashboard_custom_access_token_hook(jsonb) from public, anon, authenticated, service_role;
--> statement-breakpoint
grant execute on function public.dashboard_before_user_created(jsonb),
  public.dashboard_custom_access_token_hook(jsonb) to supabase_auth_admin;
--> statement-breakpoint

-- Re-read the current role on every request, even with a previously valid JWT.
create or replace function private.current_dashboard_role()
returns text language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select l.user_role from private.dashboard_bound_login(
      (select auth.uid()), (select nullif(auth.jwt() ->> 'session_id', '')::uuid)
    ) l
  ), '');
$$;
--> statement-breakpoint
create or replace function private.is_dashboard_user()
returns boolean language sql stable security definer set search_path = ''
as $$
  select (select private.current_dashboard_role()) <> '';
$$;
--> statement-breakpoint
revoke all on function private.current_dashboard_role(), private.is_dashboard_user()
  from public, anon, service_role;
--> statement-breakpoint
grant execute on function private.current_dashboard_role(), private.is_dashboard_user() to authenticated;
