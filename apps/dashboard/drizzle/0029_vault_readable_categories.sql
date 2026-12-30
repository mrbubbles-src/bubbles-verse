-- Let readers discover a category or its parent only through a current
-- release. Empty submission destinations still require a separate grant.
do $categories$
declare
  area text;
  human text;
  agent text;
begin
  foreach area in array array['coding_vault_dev','coding_vault_prod'] loop
    human := 'bv_' || replace(area,'coding_','') || '_knowledge_contributor';
    agent := 'bv_' || replace(area,'coding_','') || '_knowledge_agent';

    execute format($f$
      create function %1$I.knowledge_categories(target uuid, options jsonb) returns jsonb
      language plpgsql stable security definer set search_path = '' as $body$
      declare
        caller record;
        result jsonb;
        needle text := coalesce(options->>'query','');
        category text := options->>'categoryId';
        num integer := least(coalesce((options->>'limit')::integer,5),20)+1;
        skip integer := coalesce((options->>'offset')::integer,0);
      begin
        if target is null then
          select * into caller from %1$I.knowledge_public_principal(array['read']);
          if not found then return jsonb_build_object('error','not_found'); end if;
          with live as (
            select distinct k.id,k."parentId" from %1$I.content_items c
              join %1$I.vault_entries e on e."contentItemId"=c.id
              join %1$I.vault_categories k on k.id=e."primaryCategoryId"
              where c.status='published' and c."contentType"='vault_entry'
          ), permitted as (select id from live union select "parentId" from live)
          select jsonb_agg(entry) into result from (
            select c.id as "categoryId",c.name,c."parentId",p.name as "parentName"
              from permitted v join %1$I.vault_categories c on c.id=v.id
              left join %1$I.vault_categories p on p.id=c."parentId"
              where (category is null or c."parentId"=category)
                and strpos(lower(c.name),lower(needle))>0
              order by coalesce(p."sortOrder",c."sortOrder"),coalesce(p.id,c.id),
                c."parentId" nulls first,c."sortOrder",c.id limit num offset skip
          ) entry;
        else
          select * into caller from %1$I.knowledge_scopes() where target_id=target and 'read'=any(rights);
          if not found then return jsonb_build_object('error','not_found'); end if;
          with live as (
            select distinct k.id,k."parentId" from %1$I.knowledge_releases r
              join %1$I.knowledge_revisions v on v.id=r."revisionId"
              join %1$I.space_categories k on k.id=v."categoryId" and k."spaceId"=r."spaceId"
              where r."spaceId"=target
          ), permitted as (select id from live union select "parentId" from live)
          select jsonb_agg(entry) into result from (
            select c.id as "categoryId",c.name,c."parentId",p.name as "parentName"
              from permitted v join %1$I.space_categories c on c.id=v.id and c."spaceId"=target
              left join %1$I.space_categories p on p.id=c."parentId" and p."spaceId"=target
              where (category is null or c."parentId"=category::uuid)
                and strpos(lower(c.name),lower(needle))>0
              order by coalesce(p."sortOrder",c."sortOrder"),coalesce(p.id,c.id),
                c."parentId" nulls first,c."sortOrder",c.id limit num offset skip
          ) entry;
        end if;
        return jsonb_build_object('scope',to_jsonb(caller),'rows',coalesce(result,'[]'::jsonb));
      end
      $body$
    $f$,area);
    execute format('revoke all on function %I.knowledge_categories(uuid,jsonb) from public,
      anon,authenticated,service_role,supabase_auth_admin,bv_author_card_reader,
      bv_vault_dev_reader,bv_vault_prod_reader,bv_vault_dev_writer,bv_vault_prod_writer',area);
    execute format('grant execute on function %I.knowledge_categories(uuid,jsonb) to %I,%I',area,human,agent);
  end loop;
end
$categories$;
