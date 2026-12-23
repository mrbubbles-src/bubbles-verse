-- Verify both sides of the boundary, including column grants and identities.
do $check$
declare
  stage text;
  area text;
  topic text;
  target regclass;
  writer text;
  reader text;
  denied text;
  other text;
begin
  foreach stage in array array['dev','prod'] loop
    area:='website_'||stage;
    other:=case when stage='dev' then 'prod' else 'dev' end;
    reader:='bv_site_'||stage||'_reader';
    writer:='bv_site_'||stage||'_writer';
    foreach topic in array array['career','mascots','texts'] loop
      target:=to_regclass(area||'.'||topic);
      if not exists (select from pg_class where oid=target and relrowsecurity)
        or not has_column_privilege(reader,target,'id','select')
        or not has_column_privilege(reader,target,'published','select')
        or exists (select from pg_attribute where attrelid=target and attnum>0 and not attisdropped
          and attname not in ('id','published') and has_column_privilege(reader,target,attname,'select'))
        or has_any_column_privilege(reader,target,'insert,update,references')
        or has_table_privilege(reader,target,'delete,truncate,trigger')
        or not has_column_privilege(writer,target,'draft','insert')
        or not has_column_privilege(writer,target,'published','update')
        or has_column_privilege(writer,target,'id','insert,update')
        or has_table_privilege(writer,target,'delete,truncate,trigger')
      then raise exception 'Unexpected website grants for %',target; end if;
      foreach denied in array array['anon','authenticated','service_role',
        'bv_site_'||other||'_reader','bv_site_'||other||'_writer'] loop
        if has_any_column_privilege(denied,target,'select,insert,update,references')
          or has_table_privilege(denied,target,'delete,truncate,trigger')
        then raise exception 'Unexpected access for % to %',denied,target; end if;
      end loop;
    end loop;
  end loop;
end
$check$;
