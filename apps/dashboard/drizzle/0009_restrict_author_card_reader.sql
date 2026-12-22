-- Public API readers keep their existing grants. The public view uses the caller's
-- rights. Its private source runs as a role with no login, no write privileges,
-- explicit column grants and RLS on both source tables.
do $preflight$
begin
  if to_regrole('bv_author_card_reader') is not null
    or to_regclass('private.published_author_cards') is not null
    or to_regclass('public.published_author_profiles') is null
    or exists(select from pg_policies where schemaname='public' and tablename='profiles'
      and policyname='public read published author profiles')
    or (select count(*) from pg_class where oid in ('public.profiles'::regclass,
        'public.content_items'::regclass) and relrowsecurity) <> 2
  then raise exception 'Unexpected author projection. Verify 0005 and the current privileges first.';
  end if;
end
$preflight$;
--> statement-breakpoint
create role bv_author_card_reader nologin noinherit;
--> statement-breakpoint
grant bv_author_card_reader to postgres with inherit false, set true;
--> statement-breakpoint
grant usage on schema public to bv_author_card_reader;
--> statement-breakpoint
grant select (id,"displayName",slug,"avatarUrl",bio) on public.profiles to bv_author_card_reader;
--> statement-breakpoint
grant select ("authorProfileId",status) on public.content_items to bv_author_card_reader;
--> statement-breakpoint
create policy author_card_content on public.content_items for select to bv_author_card_reader
  using (status = 'published');
--> statement-breakpoint
create policy author_card_profiles on public.profiles for select to bv_author_card_reader
  using (exists (
    select 1 from public.content_items ci
    where ci."authorProfileId" = profiles.id and ci.status = 'published'
  ));
--> statement-breakpoint

-- Preserve the published-only filter independently of future policy additions.
create view private.published_author_cards with (security_barrier = true) as
select p.id, p."displayName", p.slug, p."avatarUrl", p.bio
from public.profiles p
where exists (
  select 1 from public.content_items ci
  where ci."authorProfileId" = p.id and ci.status = 'published'
);
--> statement-breakpoint
revoke all on private.published_author_cards from public, anon, authenticated, service_role;
--> statement-breakpoint
do $grants$
declare
  api_role text;
begin
  foreach api_role in array array['anon','authenticated','service_role'] loop
    if has_table_privilege(api_role,'public.published_author_profiles','select') then
      execute format('grant select on private.published_author_cards to %I', api_role);
    end if;
  end loop;
end
$grants$;
--> statement-breakpoint

-- ALTER OWNER requires CREATE on the target schema during the transfer only.
grant usage, create on schema private to bv_author_card_reader;
--> statement-breakpoint
alter view private.published_author_cards owner to bv_author_card_reader;
--> statement-breakpoint
revoke create on schema private from bv_author_card_reader;
--> statement-breakpoint
set local role bv_author_card_reader;
--> statement-breakpoint
grant select on private.published_author_cards to postgres;
--> statement-breakpoint
reset role;
--> statement-breakpoint

-- CREATE OR REPLACE preserves the public view's OID, column names and API grants.
create or replace view public.published_author_profiles
  with (security_barrier = true, security_invoker = true) as
select id, "displayName", slug, "avatarUrl", bio from private.published_author_cards;
