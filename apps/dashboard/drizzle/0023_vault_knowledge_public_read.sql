-- The public projection starts at existing published articles. Only approved
-- metadata for a live entry can participate in type filters or search results.
do $public_read$
declare
  area text;
  agent text;
  helper text;
begin
  foreach area in array array['coding_vault_dev','coding_vault_prod'] loop
    agent := 'bv_' || replace(area,'coding_','') || '_knowledge_agent';

    execute format($f$
      create function %1$I.knowledge_published(article text)
      returns table("itemId" text,"revisionId" text,"articleType" text,"categoryId" text,"categoryName" text,
        "parentId" text,"parentName" text,slug text,title text,description text,tags text[],body text)
      language sql stable security definer set search_path = '' as $body$
        with visible as (
          select c.id,c.title,c.description,c.slug,c."serializedContent",c."updatedAt",c."authorProfileId",
            k.id as category,k.name as category_name,p.id as parent,p.name as parent_name,
            array(select t.tag from %1$I.content_item_tags t where t."contentItemId"=c.id order by t.tag) as tags,
            approved.doc
          from %1$I.content_items c join %1$I.vault_entries e on e."contentItemId"=c.id
          join %1$I.vault_categories k on e."primaryCategoryId"=k.id
          left join %1$I.vault_categories p on k."parentId"=p.id
          left join lateral (
            select v.document as doc from %1$I.publication_proposals q
              join %1$I.publication_versions v on q."candidateId"=v.id
              where q."publishedItemId"=c.id and q.status='published'
              order by q."updatedAt" desc,q.id desc limit 1
          ) approved on true
          where c.status='published' and c."contentType"='vault_entry' and (article is null or c.id=article)
        )
        select v.id,encode(sha256(convert_to(jsonb_build_array(v.id,v.title,v.description,v.slug,v."serializedContent",
          v."updatedAt",v."authorProfileId",v.tags,v.category,v.category_name,v.parent,v.parent_name,
          coalesce(v.doc->>'articleType','knowledge_article'))::text,'UTF8')),'hex'),
          coalesce(v.doc->>'articleType','knowledge_article'),v.category,v.category_name,v.parent,v.parent_name,
          v.slug,v.title,v.description,v.tags,
          case when v.doc->>'serializedContent'=v."serializedContent" then v.doc->>'markdown'
            else v."serializedContent" end
        from visible v
      $body$
    $f$,area);

    execute format($f$
      create function %1$I.knowledge_public_search(options jsonb) returns jsonb
      language plpgsql stable security definer set search_path = '' as $body$
      declare
        caller record;
        result jsonb;
        needle text := coalesce(options->>'query','');
        category text := options->>'categoryId';
        num integer := least(coalesce((options->>'limit')::integer,5),20)+1;
        skip integer := coalesce((options->>'offset')::integer,0);
      begin
        select * into caller from %1$I.knowledge_public_principal(case when options->>'mode'='targets'
          then array['suggest'] else array['read'] end);
        if not found then return jsonb_build_object('error','not_found'); end if;
        if options->>'mode'='targets' then
          select jsonb_agg(k) into result from (
            select distinct "categoryId","categoryName" as name,"parentId","parentName"
              from %1$I.knowledge_published(null)
              where "parentId" is not null and (category is null or "parentId"=category)
                and strpos(lower("categoryName"),lower(needle))>0
              order by "parentName",name,"categoryId" limit num offset skip
          ) k;
        else
          with visible as materialized (
            select * from %1$I.knowledge_published(null) v
              where (category is null or category in (v."categoryId",v."parentId"))
              and (options->>'articleType' is null or v."articleType"=options->>'articleType')
              and v.tags @> array(select jsonb_array_elements_text(options->'tags'))
          ), ranked as materialized (
            select "itemId","revisionId","articleType","categoryId","categoryName","parentName",
              title,description,slug,tags,%1$I.knowledge_score(needle,title,description,tags,body) as relevance
              from visible
          )
          select jsonb_agg(hit) into result from (
            select * from ranked where relevance>0 order by relevance desc,"itemId" limit num offset skip
          ) hit;
        end if;
        return jsonb_build_object('scope',to_jsonb(caller),'rows',coalesce(result,'[]'::jsonb));
      end
      $body$
    $f$,area);

    execute format($f$
      create function %1$I.knowledge_public_article(article text) returns jsonb
      language sql stable security definer set search_path = '' as $body$
        select to_jsonb(v) from %1$I.knowledge_published(article) v
          where v."itemId"=article and exists(select from %1$I.knowledge_public_principal(array['read']))
      $body$
    $f$,area);

    foreach helper in array array['knowledge_published(text)','knowledge_public_search(jsonb)',
      'knowledge_public_article(text)'] loop
      execute format('revoke all on function %I.%s from public,anon,authenticated,service_role,
        bv_vault_dev_reader,bv_vault_prod_reader,bv_vault_dev_writer,bv_vault_prod_writer',area,helper);
    end loop;
    execute format('grant execute on function %1$I.knowledge_public_search(jsonb),
      %1$I.knowledge_public_article(text) to %2$I',area,agent);
  end loop;
end
$public_read$;
