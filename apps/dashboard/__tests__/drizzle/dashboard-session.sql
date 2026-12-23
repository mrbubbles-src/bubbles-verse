-- Run inside a rolled-back transaction. Needs one verified GitHub owner.
-- Only change request settings, never the invitation, login or session itself.
do $session$
declare
  actor uuid;
  active_session uuid;
  expected_profiles integer;
  expected_invitations integer;
  claims jsonb;
  original text := current_setting('request.jwt.claims', true);
begin
  select b.auth_user_id, s.id into actor,active_session
    from private.dashboard_github_bindings b join auth.sessions s on s.user_id=b.auth_user_id
    join lateral private.dashboard_bound_login(b.auth_user_id,s.id) l on l.user_role='owner'
    limit 1;
  if actor is null then raise exception 'Missing active owner session'; end if;
  select count(*) into expected_profiles from public.profiles;
  select count(*) into expected_invitations from private.dashboard_github_allowlist;

  claims := jsonb_build_object('sub',actor,'role','authenticated','session_id',active_session,
                              'user_role','owner','dashboard_access',true);
  perform set_config('request.jwt.claims',claims::text,true);
  set local role authenticated;
  if not private.is_dashboard_owner() or (select count(*) from public.profiles)<>expected_profiles
    or (select count(*) from private.dashboard_github_allowlist)<>expected_invitations
  then raise exception 'Owner read failed'; end if;
  reset role;

  -- Same user and old owner claims, but the session is no longer valid.
  perform set_config('request.jwt.claims',jsonb_set(claims,'{session_id}',to_jsonb(gen_random_uuid()))::text,true);
  set local role authenticated;
  if private.is_dashboard_user() or exists (select from public.profiles)
    or exists (select from private.dashboard_github_allowlist)
    or exists (select from public.app_modules where not "isActive")
    or exists (select from public.profile_social_links l
      where not exists (select from public.published_author_profiles a where a.id=l."profileId"))
  then raise exception 'Stale claims provided access'; end if;
  reset role;
  perform set_config('request.jwt.claims',coalesce(original,''),true);
end
$session$;
