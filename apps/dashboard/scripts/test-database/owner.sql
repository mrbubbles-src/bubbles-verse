-- Supply a synthetic account for the session checks. No external login.
do $fixture$
declare
  person uuid := gen_random_uuid();
  session_id uuid := gen_random_uuid();
begin
  insert into auth.users (id,email,email_confirmed_at,raw_app_meta_data)
    values (person,'owner@example.invalid',now(),'{"provider":"github"}');
  insert into auth.identities (user_id,provider,provider_id,identity_data)
    values (person,'github','12345','{"email":"owner@example.invalid","sub":"12345","email_verified":true,"user_name":"fixture"}');
  insert into auth.sessions (id,user_id) values (session_id,person);
  insert into auth.mfa_amr_claims values (session_id,'oauth');
  insert into private.dashboard_github_allowlist (github_username,email,user_role)
    values ('fixture','owner@example.invalid','owner');
  if private.bind_dashboard_github(person,session_id) is not true then
    raise exception 'Fixture identity did not bind';
  end if;
  insert into public.profiles (id,"authUserId","displayName",slug,email,role)
    values ('fixture-owner',person::text,'Fixture','fixture','owner@example.invalid','owner');
end
$fixture$;
