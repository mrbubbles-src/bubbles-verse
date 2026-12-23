-- One bilingual homepage draft per stage. Existing editorial records are untouched.
do $home$
declare
  stage text;
  area text;
  writer text;
  reader text;
begin
  foreach stage in array array['dev','prod'] loop
    area:='website_'||stage;
    writer:='bv_site_'||stage||'_writer';
    reader:='bv_site_'||stage||'_reader';
    if obj_description(to_regnamespace(area),'pg_namespace') is distinct from 'bubbles-verse website projects v1'
      or not exists(select from pg_class where oid=to_regclass(area||'.mascots') and relrowsecurity)
      or (select count(*) from pg_roles where rolname in (reader,writer)
        and not rolcanlogin and not rolbypassrls and not rolsuper)<>2
    then raise exception 'Unexpected website environment'; end if;

    execute format($create$
      create table %I.texts (
        id text primary key default 'home' check (id='home'),
        revision integer not null default 1 check (revision>0),
        draft jsonb not null,
        updated_at timestamptz not null default now(),
        published jsonb,
        published_revision integer check (published_revision between 1 and revision),
        published_at timestamptz,
        check (num_nonnulls(published, published_revision, published_at) in (0,3)),
        check ((draft->>'kind'='intro') is true and octet_length(draft::text)<=16384),
        check (published is null or ((published->>'kind'='intro') is true and octet_length(published::text)<=16384))
      )
    $create$,area);
    execute format('alter table %I.texts enable row level security',area);
    execute format('revoke all on %I.texts from public,anon,authenticated,service_role,%I,%I',area,reader,writer);
    execute format('grant select,insert(draft),update(draft,revision,updated_at,published,published_revision,published_at)
      on %I.texts to %I',area,writer);
    execute format('grant select(id,published) on %I.texts to %I',area,reader);
    execute format('create policy website_editor on %I.texts for all to %I using (true) with check (true)',area,writer);
    execute format('create policy published_only on %I.texts for select to %I using (published is not null)',area,reader);
  end loop;
end
$home$;
