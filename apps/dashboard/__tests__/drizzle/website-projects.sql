-- Fail closed if either stage, column grant or role boundary changes.
do $check$
declare
  stage text;
  area text;
  other_area text;
  writer text;
  reader text;
  r text;
begin
  foreach stage in array array['dev','prod'] loop
    area:='website_'||stage;
    other_area:=case when stage='dev' then 'website_prod' else 'website_dev' end;
    writer:='bv_site_'||stage||'_writer';
    reader:='bv_site_'||stage||'_reader';
    if not exists (
      select 1 from pg_class where oid=to_regclass(area||'.projects') and relrowsecurity
    ) or not has_column_privilege(reader,area||'.projects','published','select')
      or not has_column_privilege(reader,area||'.projects','id','select')
      or exists (select 1 from pg_attribute where attrelid=to_regclass(area||'.projects')
        and attnum>0 and not attisdropped and attname not in ('published','id')
        and has_column_privilege(reader,area||'.projects',attname,'select'))
      or has_table_privilege(reader,area||'.projects','insert,update,delete')
      or not has_table_privilege(writer,area||'.projects','update')
      or has_table_privilege(writer,area||'.projects','delete,truncate')
    then raise exception 'Unexpected website permissions'; end if;

    foreach r in array array[reader,writer] loop
      if exists (select 1 from pg_roles where rolname=r and (rolcanlogin or rolbypassrls or rolsuper or rolcreaterole or rolcreatedb))
         or has_schema_privilege(r,other_area,'usage')
         or has_any_column_privilege(r,other_area||'.projects','select,update,insert')
         or not pg_has_role('postgres',r,'SET')
      then raise exception 'Cross-environment role access'; end if;
    end loop;
    foreach r in array array['anon','authenticated','service_role'] loop
      if has_schema_privilege(r,area,'usage')
         or has_any_column_privilege(r,area||'.projects','select,update,insert')
         or pg_has_role(r,writer,'MEMBER') or pg_has_role(r,reader,'MEMBER')
      then raise exception 'Unexpected Data API access'; end if;
    end loop;
  end loop;
end
$check$;
