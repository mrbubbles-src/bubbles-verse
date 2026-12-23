-- Run atomically. This installation's entire shared editorial dataset consists of
-- development fixtures. Do not apply to a mixed dataset or a live publication.
set local lock_timeout = '4s';
--> statement-breakpoint
lock table public.content_items, public.content_item_tags, public.vault_categories,
  public.vault_entries in access exclusive mode;
--> statement-breakpoint
do $preflight$
begin
  if (exists(select from public.content_items) or exists(select from public.vault_categories))
    and current_setting('bubbles.vault_history',true) is distinct from 'development'
  then raise exception 'Confirm that ALL existing editorial records belong to development before migrating.'; end if;
  if to_regrole('bv_author_card_reader') is null
    or to_regclass('private.published_author_cards') is null
    or exists (
      select from public.content_items c
      left join public.app_modules m on m.id=c."appModuleId"
      left join public.vault_entries v on v."contentItemId"=c.id
      where c."contentType" <> 'vault_entry' or m.slug is distinct from 'vault'
        or v."contentItemId" is null
    ) or exists (
      select from pg_constraint where confrelid in ('public.content_items'::regclass,
        'public.content_item_tags'::regclass,'public.vault_categories'::regclass,
        'public.vault_entries'::regclass) and conrelid not in ('public.content_items'::regclass,
        'public.content_item_tags'::regclass,'public.vault_categories'::regclass,
        'public.vault_entries'::regclass)
    ) or exists (
      select from pg_class where oid in ('public.content_items'::regclass,
        'public.content_item_tags'::regclass,'public.vault_categories'::regclass,
        'public.vault_entries'::regclass) and (not relrowsecurity or relkind <> 'r')
    )
  then raise exception 'Unexpected shared content or dependency. Review the editorial migration first.';
  end if;
end
$preflight$;
--> statement-breakpoint

CREATE SCHEMA "blog_dev";
--> statement-breakpoint
CREATE SCHEMA "blog_prod";
--> statement-breakpoint
CREATE SCHEMA "coding_vault_dev";
--> statement-breakpoint
CREATE SCHEMA "coding_vault_prod";
--> statement-breakpoint

-- Preserve the actual development rows, primary keys, indexes and internal FKs.
alter table public.content_items set schema coding_vault_dev;
--> statement-breakpoint
alter table public.content_item_tags set schema coding_vault_dev;
--> statement-breakpoint
alter table public.vault_categories set schema coding_vault_dev;
--> statement-breakpoint
alter table public.vault_entries set schema coding_vault_dev;
--> statement-breakpoint
alter table coding_vault_dev.content_items add constraint content_type_check check ("contentType"='vault_entry');
--> statement-breakpoint
revoke select (status, "authorProfileId") on coding_vault_dev.content_items from bv_author_card_reader;
--> statement-breakpoint
drop policy "dashboard delete content item tags" on coding_vault_dev.content_item_tags;
--> statement-breakpoint
drop policy "dashboard insert content item tags" on coding_vault_dev.content_item_tags;
--> statement-breakpoint
drop policy "dashboard read content item tags" on coding_vault_dev.content_item_tags;
--> statement-breakpoint
drop policy "public read published content item tags" on coding_vault_dev.content_item_tags;
--> statement-breakpoint
drop policy "author_card_content" on coding_vault_dev.content_items;
--> statement-breakpoint
drop policy "dashboard insert content items" on coding_vault_dev.content_items;
--> statement-breakpoint
drop policy "dashboard read content items" on coding_vault_dev.content_items;
--> statement-breakpoint
drop policy "dashboard update content items" on coding_vault_dev.content_items;
--> statement-breakpoint
drop policy "owners and editors delete content items" on coding_vault_dev.content_items;
--> statement-breakpoint
drop policy "public read published content items" on coding_vault_dev.content_items;
--> statement-breakpoint
drop policy "dashboard read vault categories" on coding_vault_dev.vault_categories;
--> statement-breakpoint
drop policy "owners and editors manage vault categories" on coding_vault_dev.vault_categories;
--> statement-breakpoint
drop policy "public read published vault categories" on coding_vault_dev.vault_categories;
--> statement-breakpoint
drop policy "dashboard manage vault entries" on coding_vault_dev.vault_entries;
--> statement-breakpoint
drop policy "dashboard read vault entries" on coding_vault_dev.vault_entries;
--> statement-breakpoint
drop policy "public read published vault entries" on coding_vault_dev.vault_entries;
--> statement-breakpoint

-- The old policies were its only callers. Fail on any new dependency.
drop function private.can_edit_content_item(text);
--> statement-breakpoint

-- The other three namespaces deliberately start empty. FKs always stay in the
-- same environment, except for shared module metadata and Dashboard profiles.
CREATE TABLE "blog_dev"."content_items" (
  "id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "appModuleId" text NOT NULL,
  "contentType" text NOT NULL,
  "title" text NOT NULL,
  "slug" text NOT NULL,
  "description" text DEFAULT '' NOT NULL,
  "status" "public"."content_status" DEFAULT 'draft' NOT NULL,
  "editorContent" jsonb NOT NULL,
  "serializedContent" text DEFAULT '' NOT NULL,
  "authorProfileId" text NOT NULL,
  "createdByProfileId" text NOT NULL,
  "updatedByProfileId" text NOT NULL,
  "publishedAt" timestamp(3),
  "createdAt" timestamp(3) DEFAULT now() NOT NULL,
  "updatedAt" timestamp(3) DEFAULT now() NOT NULL,
  CONSTRAINT "content_type_check" CHECK ("contentType" = 'blog_post')
);
--> statement-breakpoint
ALTER TABLE "blog_dev"."content_items" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "blog_dev"."content_item_tags" (
  "id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "contentItemId" text NOT NULL,
  "tag" text NOT NULL,
  "createdAt" timestamp(3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "blog_dev"."content_item_tags" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "blog_prod"."content_items" (
  "id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "appModuleId" text NOT NULL,
  "contentType" text NOT NULL,
  "title" text NOT NULL,
  "slug" text NOT NULL,
  "description" text DEFAULT '' NOT NULL,
  "status" "public"."content_status" DEFAULT 'draft' NOT NULL,
  "editorContent" jsonb NOT NULL,
  "serializedContent" text DEFAULT '' NOT NULL,
  "authorProfileId" text NOT NULL,
  "createdByProfileId" text NOT NULL,
  "updatedByProfileId" text NOT NULL,
  "publishedAt" timestamp(3),
  "createdAt" timestamp(3) DEFAULT now() NOT NULL,
  "updatedAt" timestamp(3) DEFAULT now() NOT NULL,
  CONSTRAINT "content_type_check" CHECK ("contentType" = 'blog_post')
);
--> statement-breakpoint
ALTER TABLE "blog_prod"."content_items" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "blog_prod"."content_item_tags" (
  "id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "contentItemId" text NOT NULL,
  "tag" text NOT NULL,
  "createdAt" timestamp(3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "blog_prod"."content_item_tags" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "coding_vault_prod"."vault_categories" (
  "id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "slug" text NOT NULL,
  "description" text DEFAULT '' NOT NULL,
  "parentId" text,
  "sortOrder" integer DEFAULT 0 NOT NULL,
  "createdAt" timestamp(3) DEFAULT now() NOT NULL,
  "updatedAt" timestamp(3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."vault_categories" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "coding_vault_prod"."vault_entries" (
  "contentItemId" text PRIMARY KEY NOT NULL,
  "primaryCategoryId" text NOT NULL,
  "createdAt" timestamp(3) DEFAULT now() NOT NULL,
  "updatedAt" timestamp(3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."vault_entries" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "coding_vault_prod"."content_items" (
  "id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "appModuleId" text NOT NULL,
  "contentType" text NOT NULL,
  "title" text NOT NULL,
  "slug" text NOT NULL,
  "description" text DEFAULT '' NOT NULL,
  "status" "public"."content_status" DEFAULT 'draft' NOT NULL,
  "editorContent" jsonb NOT NULL,
  "serializedContent" text DEFAULT '' NOT NULL,
  "authorProfileId" text NOT NULL,
  "createdByProfileId" text NOT NULL,
  "updatedByProfileId" text NOT NULL,
  "publishedAt" timestamp(3),
  "createdAt" timestamp(3) DEFAULT now() NOT NULL,
  "updatedAt" timestamp(3) DEFAULT now() NOT NULL,
  CONSTRAINT "content_type_check" CHECK ("contentType" = 'vault_entry')
);
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."content_items" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "coding_vault_prod"."content_item_tags" (
  "id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "contentItemId" text NOT NULL,
  "tag" text NOT NULL,
  "createdAt" timestamp(3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."content_item_tags" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "blog_dev"."content_items" ADD CONSTRAINT "content_items_appModuleId_app_modules_id_fk" FOREIGN KEY ("appModuleId") REFERENCES "public"."app_modules"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "blog_dev"."content_items" ADD CONSTRAINT "content_items_authorProfileId_profiles_id_fk" FOREIGN KEY ("authorProfileId") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "blog_dev"."content_items" ADD CONSTRAINT "content_items_createdByProfileId_profiles_id_fk" FOREIGN KEY ("createdByProfileId") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "blog_dev"."content_items" ADD CONSTRAINT "content_items_updatedByProfileId_profiles_id_fk" FOREIGN KEY ("updatedByProfileId") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "blog_dev"."content_item_tags" ADD CONSTRAINT "content_item_tags_contentItemId_content_items_id_fk" FOREIGN KEY ("contentItemId") REFERENCES "blog_dev"."content_items"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "blog_prod"."content_items" ADD CONSTRAINT "content_items_appModuleId_app_modules_id_fk" FOREIGN KEY ("appModuleId") REFERENCES "public"."app_modules"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "blog_prod"."content_items" ADD CONSTRAINT "content_items_authorProfileId_profiles_id_fk" FOREIGN KEY ("authorProfileId") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "blog_prod"."content_items" ADD CONSTRAINT "content_items_createdByProfileId_profiles_id_fk" FOREIGN KEY ("createdByProfileId") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "blog_prod"."content_items" ADD CONSTRAINT "content_items_updatedByProfileId_profiles_id_fk" FOREIGN KEY ("updatedByProfileId") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "blog_prod"."content_item_tags" ADD CONSTRAINT "content_item_tags_contentItemId_content_items_id_fk" FOREIGN KEY ("contentItemId") REFERENCES "blog_prod"."content_items"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."vault_categories" ADD CONSTRAINT "vault_categories_parentId_vault_categories_id_fk" FOREIGN KEY ("parentId") REFERENCES "coding_vault_prod"."vault_categories"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."vault_entries" ADD CONSTRAINT "vault_entries_contentItemId_content_items_id_fk" FOREIGN KEY ("contentItemId") REFERENCES "coding_vault_prod"."content_items"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."vault_entries" ADD CONSTRAINT "vault_entries_primaryCategoryId_vault_categories_id_fk" FOREIGN KEY ("primaryCategoryId") REFERENCES "coding_vault_prod"."vault_categories"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."content_items" ADD CONSTRAINT "content_items_appModuleId_app_modules_id_fk" FOREIGN KEY ("appModuleId") REFERENCES "public"."app_modules"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."content_items" ADD CONSTRAINT "content_items_authorProfileId_profiles_id_fk" FOREIGN KEY ("authorProfileId") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."content_items" ADD CONSTRAINT "content_items_createdByProfileId_profiles_id_fk" FOREIGN KEY ("createdByProfileId") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."content_items" ADD CONSTRAINT "content_items_updatedByProfileId_profiles_id_fk" FOREIGN KEY ("updatedByProfileId") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."content_item_tags" ADD CONSTRAINT "content_item_tags_contentItemId_content_items_id_fk" FOREIGN KEY ("contentItemId") REFERENCES "coding_vault_prod"."content_items"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "content_items_app_type_slug_idx" ON "blog_dev"."content_items" USING btree ("appModuleId","contentType","slug");
--> statement-breakpoint
CREATE INDEX "content_items_updated_at_idx" ON "blog_dev"."content_items" USING btree ("updatedAt");
--> statement-breakpoint
CREATE INDEX "content_items_status_updated_at_idx" ON "blog_dev"."content_items" USING btree ("status","updatedAt");
--> statement-breakpoint
CREATE UNIQUE INDEX "content_item_tags_content_item_tag_idx" ON "blog_dev"."content_item_tags" USING btree ("contentItemId","tag");
--> statement-breakpoint
CREATE UNIQUE INDEX "content_items_app_type_slug_idx" ON "blog_prod"."content_items" USING btree ("appModuleId","contentType","slug");
--> statement-breakpoint
CREATE INDEX "content_items_updated_at_idx" ON "blog_prod"."content_items" USING btree ("updatedAt");
--> statement-breakpoint
CREATE INDEX "content_items_status_updated_at_idx" ON "blog_prod"."content_items" USING btree ("status","updatedAt");
--> statement-breakpoint
CREATE UNIQUE INDEX "content_item_tags_content_item_tag_idx" ON "blog_prod"."content_item_tags" USING btree ("contentItemId","tag");
--> statement-breakpoint
CREATE UNIQUE INDEX "vault_categories_slug_idx" ON "coding_vault_prod"."vault_categories" USING btree ("slug");
--> statement-breakpoint
CREATE UNIQUE INDEX "content_items_app_type_slug_idx" ON "coding_vault_prod"."content_items" USING btree ("appModuleId","contentType","slug");
--> statement-breakpoint
CREATE INDEX "content_items_updated_at_idx" ON "coding_vault_prod"."content_items" USING btree ("updatedAt");
--> statement-breakpoint
CREATE INDEX "content_items_status_updated_at_idx" ON "coding_vault_prod"."content_items" USING btree ("status","updatedAt");
--> statement-breakpoint
CREATE UNIQUE INDEX "content_item_tags_content_item_tag_idx" ON "coding_vault_prod"."content_item_tags" USING btree ("contentItemId","tag");
--> statement-breakpoint

-- Bootstrap the existing shared module for new installations only. Blog stays
-- inactive until a real application opts in. No app can change this registry.
insert into public.app_modules (slug, name, "isActive") values
 ('vault','Coding Vault',true), ('blog','Blog',false)
on conflict (slug) do nothing;
--> statement-breakpoint
do $scopes$
declare
  scope text;
  module text;
  prefix text;
  writer text;
  reader text;
  tab text;
begin
  foreach scope in array array['coding_vault_dev','coding_vault_prod','blog_dev','blog_prod'] loop
    module := case when scope in ('coding_vault_dev','coding_vault_prod') then 'vault' else 'blog' end;
    prefix := 'bv_' || replace(scope,'coding_','');
    writer := prefix || '_writer';
    reader := prefix || '_reader';

    execute format('create role %I nologin noinherit',writer);
    execute format('create role %I nologin noinherit',reader);
    execute format('grant %I, %I to postgres with inherit false, set true',writer,reader);
    execute format('revoke all on schema %I from public, anon, authenticated, service_role',scope);
    execute format('revoke all on all tables in schema %I from public, anon, authenticated, service_role',scope);
    execute format('grant usage on schema %I, public to %I, %I',scope,writer,reader);
    execute format('grant select,insert,update,delete on all tables in schema %I to %I',scope,writer);
    execute format('grant select (id,slug) on public.app_modules to %I',writer);
    execute format('create policy %I on public.app_modules for select to %I using (slug=%L)',
      writer, writer, module);
    execute format('create policy manage_items on %I.content_items for all to %I
      using ("appModuleId" in (select id from public.app_modules where slug=%L))
      with check ("appModuleId" in (select id from public.app_modules where slug=%L))',
      scope,writer,module,module);

    foreach tab in array array['content_item_tags','vault_entries','vault_categories'] loop
      if tab <> 'content_item_tags' and module <> 'vault' then continue; end if;
      execute format('create policy manage on %I.%I for all to %I using (true) with check (true)',scope,tab,writer);
    end loop;

    -- Only publish the server-generated Markdown. Raw editor state stays private.
    execute format('grant select (id,title,slug,description,status,"serializedContent",
      "authorProfileId","createdAt","updatedAt","publishedAt") on %I.content_items to %I',scope,reader);
    execute format('create policy published on %I.content_items for select to %I
      using (status = ''published'')',scope,reader);
    execute format('grant select ("contentItemId",tag) on %I.content_item_tags to %I',scope,reader);
    execute format('create policy published on %I.content_item_tags for select to %I
      using (exists (select 1 from %I.content_items c where c.id="contentItemId" and c.status=''published''))',
      scope,reader,scope);
    if module = 'vault' then
      execute format('grant select ("contentItemId","primaryCategoryId") on %I.vault_entries to %I',scope,reader);
      execute format('grant select (id,name,slug,"sortOrder","parentId") on %I.vault_categories to %I',scope,reader);
      execute format('create policy published on %I.vault_entries for select to %I
        using (exists (select 1 from %I.content_items c where c.id="contentItemId" and c.status=''published''))',
        scope,reader,scope);
      execute format('create policy published on %I.vault_categories for select to %I
        using (exists (select 1 from %I.vault_entries v where v."primaryCategoryId"=vault_categories.id))',
        scope,reader,scope);
      execute format('grant select (id,"displayName","avatarUrl") on public.profiles to %I',reader);
      execute format('create policy %I on public.profiles for select to %I
        using (exists (select 1 from %I.content_items c where c."authorProfileId"=profiles.id and c.status=''published''))',
        reader,reader,scope);
    end if;
  end loop;
end
$scopes$;
--> statement-breakpoint

-- Views and RLS expressions follow object IDs across SET SCHEMA. Rebind every
-- public author and social-link check to production before this transaction ends.
grant usage on schema coding_vault_prod, blog_prod to bv_author_card_reader;
--> statement-breakpoint
grant select (status,"authorProfileId") on coding_vault_prod.content_items,
  blog_prod.content_items to bv_author_card_reader;
--> statement-breakpoint
create policy author_card_content on coding_vault_prod.content_items
  for select to bv_author_card_reader using (status='published');
--> statement-breakpoint
create policy author_card_content on blog_prod.content_items
  for select to bv_author_card_reader using (status='published');
--> statement-breakpoint
alter policy author_card_profiles on public.profiles using (
  exists (select 1 from coding_vault_prod.content_items c where c."authorProfileId"=profiles.id and c.status='published')
  or exists (select 1 from blog_prod.content_items c where c."authorProfileId"=profiles.id and c.status='published')
);
--> statement-breakpoint
grant create on schema private to bv_author_card_reader;
--> statement-breakpoint
set local role bv_author_card_reader;
--> statement-breakpoint
create or replace view private.published_author_cards with (security_barrier=true) as
select p.id,p."displayName",p.slug,p."avatarUrl",p.bio
from public.profiles p
where exists (select 1 from coding_vault_prod.content_items c where c."authorProfileId"=p.id and c.status='published')
   or exists (select 1 from blog_prod.content_items c where c."authorProfileId"=p.id and c.status='published');
--> statement-breakpoint
reset role;
--> statement-breakpoint
revoke create on schema private from bv_author_card_reader;
--> statement-breakpoint
alter policy "public read published author social links" on public.profile_social_links using (
  exists (select 1 from public.published_author_profiles p where p.id=profile_social_links."profileId")
);
--> statement-breakpoint
do $postflight$
begin
  if exists(select from public.published_author_profiles)
    or exists(select from pg_policies where schemaname='coding_vault_dev'
      and not (roles <@ array['bv_vault_dev_writer','bv_vault_dev_reader']::name[]))
    or exists (select from pg_policies where schemaname='public' and policyname in
      ('author_card_profiles','public read published author social links') and qual like '%_dev.%')
  then raise exception 'Unexpected development data in a public policy'; end if;
end
$postflight$;
