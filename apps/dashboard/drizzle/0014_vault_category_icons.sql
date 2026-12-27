ALTER TABLE "coding_vault_dev"."vault_categories" ADD COLUMN "iconKey" text;--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."vault_categories" ADD COLUMN "iconKey" text;--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."vault_categories" ADD CONSTRAINT "vault_categories_parent_icon" CHECK ("coding_vault_dev"."vault_categories"."iconKey" is null or "coding_vault_dev"."vault_categories"."parentId" is null);--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."vault_categories" ADD CONSTRAINT "vault_categories_parent_icon" CHECK ("coding_vault_prod"."vault_categories"."iconKey" is null or "coding_vault_prod"."vault_categories"."parentId" is null);--> statement-breakpoint

-- Return only the header of a branch with a public article. Reading the
-- category table directly still requires a public article of its own.
do $headers$
declare
  scope text;
  reader text;
begin
  foreach scope in array array['coding_vault_dev', 'coding_vault_prod'] loop
    reader := 'bv_' || replace(scope, 'coding_', '') || '_reader';
    execute format($query$
      create view %1$I.published_category_headers with (security_barrier = true) as
        select p.id, p.name, p.slug, p."sortOrder", p."iconKey"
        from %1$I.vault_categories p
        where p."parentId" is null and exists (
          select 1 from %1$I.vault_categories k
          join %1$I.vault_entries v on v."primaryCategoryId" = k.id
          join %1$I.content_items c on c.id = v."contentItemId"
          where c.status = 'published' and c."contentType" = 'vault_entry'
            and (k.id = p.id or k."parentId" = p.id)
        )
    $query$, scope);
    execute format('revoke all on %I.published_category_headers from public, anon, authenticated, service_role', scope);
    execute format('grant select (id, name, slug, "sortOrder", "iconKey") on %I.published_category_headers to %I', scope, reader);
  end loop;
end
$headers$;
