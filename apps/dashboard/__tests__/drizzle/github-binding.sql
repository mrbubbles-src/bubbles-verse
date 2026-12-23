-- Run in a transaction as the migration role on an initialized dashboard.
-- Exercises one active owner without returning account data or issuing a token.
do $checks$
declare
  owner_id uuid;
  active_session uuid;
  owner_email text;
  owner_login text;
  token_event jsonb;
  changed jsonb;
  result jsonb;
begin
  select b.auth_user_id, s.id, b.email, b.github_username
  into owner_id, active_session, owner_email, owner_login
  from private.dashboard_github_bindings b
  join auth.sessions s on s.user_id = b.auth_user_id
  join lateral private.dashboard_bound_login(b.auth_user_id, s.id) l on l.user_role = 'owner'
  order by s.id limit 1;
  if owner_id is null then raise exception 'An active, verified owner session is required'; end if;

  if has_table_privilege('authenticated', 'private.dashboard_github_bindings', 'SELECT')
    or has_table_privilege('anon', 'private.dashboard_github_bindings', 'INSERT')
    or has_function_privilege('authenticated', 'private.bind_dashboard_github(uuid,uuid)', 'execute')
    or has_function_privilege('authenticated', 'private.dashboard_bound_login(uuid,uuid)', 'execute')
    or has_function_privilege('anon', 'public.dashboard_before_user_created(jsonb)', 'execute')
    or has_function_privilege('authenticated', 'public.dashboard_custom_access_token_hook(jsonb)', 'execute')
    or not has_function_privilege('supabase_auth_admin', 'public.dashboard_custom_access_token_hook(jsonb)', 'execute')
    or not has_function_privilege('supabase_auth_admin', 'private.dashboard_bound_login(uuid,uuid)', 'execute')
    or not has_function_privilege('supabase_auth_admin', 'private.dashboard_invitation_pending(text,text)', 'execute')
    or not has_schema_privilege('supabase_auth_admin', 'private', 'usage')
  then raise exception 'Unexpected execution privileges'; end if;

  token_event := jsonb_build_object('user_id', owner_id, 'claims', jsonb_build_object(
    'sub', owner_id, 'role', 'authenticated', 'session_id', active_session, 'is_anonymous', false,
    'email', owner_email, 'user_metadata', jsonb_build_object('user_name', 'different'),
    'user_role', 'editor', 'dashboard_access', false
  ));
  result := public.dashboard_custom_access_token_hook(token_event) -> 'claims';
  if result ->> 'user_role' is distinct from 'owner'
    or result ->> 'dashboard_access' is distinct from 'true'
    or result ->> 'sub' is distinct from owner_id::text or result ? 'user_metadata'
  then raise exception 'Verified owner was not recognized'; end if;

  foreach changed in array array[
    token_event - 'user_id',
    jsonb_set(token_event, '{user_id}', to_jsonb(gen_random_uuid())),
    jsonb_set(token_event, '{claims,sub}', to_jsonb(gen_random_uuid())),
    jsonb_set(token_event, '{claims,email}', '"different@example.test"'),
    jsonb_set(token_event, '{claims,session_id}', to_jsonb(gen_random_uuid())),
    jsonb_set(token_event, '{claims,session_id}', '"malformed"'),
    jsonb_set(token_event, '{claims,is_anonymous}', 'true'),
    jsonb_build_object('claims', jsonb_build_object('email', owner_email, 'user_role', 'owner',
      'dashboard_access', true, 'user_metadata', jsonb_build_object('user_name', owner_login)))
  ] loop
    result := public.dashboard_custom_access_token_hook(changed) -> 'claims';
    if result ->> 'user_role' is distinct from 'user'
      or result ->> 'dashboard_access' is distinct from 'false'
    then raise exception 'Unverified access was accepted'; end if;
  end loop;

  if private.dashboard_invitation_pending(owner_login, owner_email)
    or exists (select from private.dashboard_bound_login(owner_id, null))
    or exists (select from private.dashboard_bound_login(gen_random_uuid(), active_session))
  then raise exception 'Binding or session isolation failed'; end if;
end;
$checks$;
