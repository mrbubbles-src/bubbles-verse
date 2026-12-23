-- After 0011. Requires no live account or profile data.
do $api$
declare
  target regclass;
  client text;
begin
  foreach target in array array['private.dashboard_github_allowlist'::regclass,
      'public.profiles'::regclass, 'public.profile_social_links'::regclass, 'public.app_modules'::regclass] loop
    if not exists (select from pg_class where oid=target and relrowsecurity)
    then raise exception 'RLS missing for %',target; end if;
    foreach client in array array['anon','authenticated'] loop
      if has_table_privilege(client,target,'insert,update,delete,truncate,references,trigger,maintain')
        or has_any_column_privilege(client,target,'insert,update,references')
        or exists (select from pg_policy where polrelid=target and polcmd<>'r'
                   and polroles && array[0::oid,client::regrole::oid])
        or (select count(*) from pg_policy where polrelid=target and polcmd='r'
          and polpermissive and polroles && array[0::oid,client::regrole::oid]) > 1
      then raise exception 'Unexpected privileges or policies on % for %',target,client; end if;
    end loop;
  end loop;
  if has_any_column_privilege('anon','public.profiles','select')
    or has_any_column_privilege('anon','private.dashboard_github_allowlist','select')
    or has_any_column_privilege('supabase_auth_admin','private.dashboard_github_allowlist','select')
    or has_function_privilege('authenticated','private.can_manage_profile(text)','execute')
    or has_function_privilege('authenticated','private.can_insert_content_item(text,text,text)','execute')
    or has_function_privilege('authenticated','private.can_manage_dashboard_content()','execute')
  then raise exception 'Unexpected access to private profile or invitation data'; end if;
  if not exists (select from pg_attribute where attrelid='private.dashboard_github_allowlist'::regclass
                 and attname='created_at' and atttypid='timestamptz'::regtype)
  then raise exception 'Invitation timestamp mismatch'; end if;
end
$api$;
