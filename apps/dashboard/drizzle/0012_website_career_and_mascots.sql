-- A row has a private working copy and an independently published snapshot.
-- Reuse the environment-specific roles from 0008. New installations start empty.
do $sections$
declare
  stage text;
  area text;
  writer text;
  reader text;
  topic text;
  kinds text[];
begin
  foreach stage in array array['dev','prod'] loop
    area:='website_'||stage;
    writer:='bv_site_'||stage||'_writer';
    reader:='bv_site_'||stage||'_reader';
    if obj_description(to_regnamespace(area),'pg_namespace') is distinct from 'bubbles-verse website projects v1'
      or not exists(select from pg_class where oid=to_regclass(area||'.projects') and relrowsecurity)
      or (select count(*) from pg_roles where rolname in (reader,writer)
        and not rolcanlogin and not rolbypassrls and not rolsuper)<>2
    then raise exception 'Unexpected website environment'; end if;

    foreach topic in array array['career','mascots'] loop
      kinds:=case when topic='career' then array['organization','milestone'] else array['mascot'] end;
      execute format($create$
        create table %I.%I (
          id text primary key default %L||gen_random_uuid()::text
            check (id ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
          revision integer not null default 1 check (revision>0),
          draft jsonb not null,
          updated_at timestamptz not null default now(),
          published jsonb,
          published_revision integer check (published_revision between 1 and revision),
          published_at timestamptz,
          check (num_nonnulls(published, published_revision, published_at) in (0,3)),
          check (((draft->>'kind')=any(%L::text[])) is true and octet_length(draft::text)<=196608),
          check (published is null or (
            (published->>'kind' = draft->>'kind') is true and octet_length(published::text)<=196608
          ))
        )
      $create$,area,topic,case when topic='mascots' then 'mascot-' else 'career-' end,kinds);
      execute format('alter table %I.%I enable row level security',area,topic);
      execute format('revoke all on %I.%I from public,anon,authenticated,service_role,%I,%I',area,topic,reader,writer);
      execute format('grant select,insert(draft),update(draft,revision,updated_at,published,published_revision,published_at)
        on %I.%I to %I',area,topic,writer);
      execute format('grant select(id,published) on %I.%I to %I',area,topic,reader);
      execute format('create policy website_editor on %I.%I for all to %I using (true) with check (true)',area,topic,writer);
      execute format('create policy published_only on %I.%I for select to %I using (published is not null)',area,topic,reader);
    end loop;
  end loop;
end
$sections$;
