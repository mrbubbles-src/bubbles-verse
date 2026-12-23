-- Read-only. No owner identifiers or usage values are returned.
do $check$
declare
  api_role text;
begin
  if not (select relrowsecurity from pg_class where oid='private.ai_usage_events'::regclass)
    or exists(select from pg_policies where schemaname='private' and tablename='ai_usage_events')
    or to_regclass('private.ai_usage_owner_time_idx') is null
    or exists(select from pg_publication_tables where schemaname='private' and tablename='ai_usage_events')
  then raise exception 'Unexpected permissions, index or publication'; end if;

  foreach api_role in array array['anon','authenticated','service_role','supabase_auth_admin'] loop
    if has_table_privilege(api_role, 'private.ai_usage_events',
      'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
      or has_any_column_privilege(api_role,'private.ai_usage_events','SELECT,INSERT,UPDATE,REFERENCES')
    then raise exception 'Unexpected access for %', api_role; end if;
  end loop;

  if (select array_agg(attname::text order by attnum) from pg_attribute
    where attrelid='private.ai_usage_events'::regclass and attnum>0 and not attisdropped)
    is distinct from array['id','owner_id','recorded_at','app','feature','source','model',
      'effort','outcome','input_tokens','cached_tokens','write_30m_tokens','write_12h_tokens',
      'output_tokens','reasoning_tokens','estimated_nano_usd','price_version']
  then raise exception 'Unexpected usage columns'; end if;
end;
$check$;
