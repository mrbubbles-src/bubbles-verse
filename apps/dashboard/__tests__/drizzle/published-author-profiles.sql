-- Run after 0010 to verify the public projection without reading any personal data.
do $check$
declare
  api_role text;
  allowed boolean;
begin
  if exists (select from pg_policies where schemaname='public' and tablename='profiles'
     and policyname='public read published author profiles')
     or not exists(select from pg_class where oid='public.profiles'::regclass and relrowsecurity)
     or not exists(select from pg_class where oid='public.published_author_profiles'::regclass
       and relkind='v' and 'security_barrier=true'=any(reloptions))
     or (select array_agg(attname::text order by attnum) from pg_attribute
          where attrelid='public.published_author_profiles'::regclass and attnum>0 and not attisdropped)
       is distinct from array['id','displayName','slug','avatarUrl','bio']
     or exists (
       with published as (
         select "authorProfileId" as id from coding_vault_prod.content_items where status='published'
         union select "authorProfileId" from blog_prod.content_items where status='published'
       )
       select from public.published_author_profiles p full join published c using(id)
         where p.id is null or c.id is null
     )
  then raise exception 'Unexpected public author projection'; end if;

  foreach api_role in array array['anon','authenticated'] loop
    allowed:=has_table_privilege(api_role,'private.published_author_cards','select');
    if allowed and not has_table_privilege(api_role,'public.profiles','select')
    then raise exception 'Unexpected new profile reader %',api_role; end if;
    if has_table_privilege(api_role,'public.published_author_profiles','select') is distinct from allowed
       or has_table_privilege(api_role,'public.published_author_profiles','insert,update,delete,truncate,trigger,references')
       or has_any_column_privilege(api_role,'public.published_author_profiles','insert,update,references')
    then raise exception 'Unexpected author privileges for %',api_role; end if;
  end loop;
end
$check$;
