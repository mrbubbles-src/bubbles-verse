-- Two disjoint workspaces within the existing database. Nothing is exposed to
-- PostgREST. The Dashboard explicitly switches to one NOLOGIN role per transaction.
do $projects$
declare
  stage text;
  area text;
  writer text;
  reader text;
  member_name text;
  marker constant text := 'bubbles-verse website projects v1';
begin
  foreach stage in array array['dev', 'prod'] loop
    area := 'website_' || stage;
    writer := 'bv_site_' || stage || '_writer';
    reader := 'bv_site_' || stage || '_reader';

    if to_regnamespace(area) is not null then
      if obj_description(to_regnamespace(area), 'pg_namespace') = marker
        and to_regclass(area || '.projects') is not null
        and to_regrole(writer) is not null and to_regrole(reader) is not null then
        continue;
      end if;
      raise exception 'Unexpected existing website schema';
    end if;
    execute format('create schema %I', area);
    execute format('comment on schema %I is %L',area,marker);
    execute format('revoke all on schema %I from public, anon, authenticated, service_role',area);
    foreach member_name in array array[reader, writer] loop
      execute format('create role %I nologin noinherit',member_name);
      execute format('grant %I to postgres with inherit false, set true', member_name);
      execute format('grant usage on schema %I to %I',area,member_name);
    end loop;

    execute format($create$
      create table %I.projects (
        id text primary key default gen_random_uuid()::text
          check (id ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
        revision integer not null default 1 check (revision > 0),
        draft jsonb not null check (jsonb_typeof(draft) = 'object'),
        updated_at timestamptz not null default now(),
        published jsonb check (jsonb_typeof(published) = 'object'),
        published_revision integer check (published_revision between 1 and revision),
        published_at timestamptz,
        check (num_nonnulls(published, published_revision, published_at) in (0, 3)),
        check (not (published ? 'pin') or (published->>'pin') in ('1','2','3','4')),
        check (octet_length(draft::text) <= 32768 and octet_length(published::text) <= 32768)
      )
    $create$,area);
    execute format('create unique index projects_pin on %I.projects ((published->>''pin'')) where published ? ''pin''',area);
    execute format('alter table %I.projects enable row level security',area);
    execute format('revoke all on %I.projects from public, anon, authenticated, service_role, %I, %I',area,reader,writer);
    execute format('grant select,insert,update on %I.projects to %I',area,writer);
    execute format('grant select(id,published) on %I.projects to %I',area,reader);
    execute format('create policy project_editor on %I.projects for all to %I using (true) with check (true)',area,writer);
    execute format('create policy published_only on %I.projects for select to %I using (published is not null)',area,reader);
  end loop;
end
$projects$;
