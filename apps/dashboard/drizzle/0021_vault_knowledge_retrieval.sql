-- Rank only authorized releases. The result is a short projection, never an editor document.
do $retrieval$
declare
  area text;
  human text;
  agent text;
  helper text;
begin
  foreach area in array array['coding_vault_dev','coding_vault_prod'] loop
    human := 'bv_' || replace(area,'coding_','') || '_knowledge_contributor';
    agent := 'bv_' || replace(area,'coding_','') || '_knowledge_agent';

    execute format($f$
      create function %1$I.knowledge_score(needle text, title text, summary text, tags text[], body text)
      returns real language sql stable set search_path = '' as $body$
        with search as (
          select plainto_tsquery('simple',needle) as q,
            setweight(to_tsvector('simple',title),'A') ||
            setweight(to_tsvector('simple',array_to_string(tags,' ')),'A') ||
            setweight(to_tsvector('simple',summary),'B') ||
            setweight(to_tsvector('simple',body),'C') as v
        )
        select case when needle='' then 1::real else
          (case when lower(title)=lower(needle) then 4
                when strpos(lower(title),lower(needle))>0 then 2
                when strpos(lower(summary||' '||array_to_string(tags,' ')||' '||body),lower(needle))>0 then 1
                else 0 end) +
          case when v @@ q then ts_rank(v,q) else 0::real end end from search
      $body$
    $f$,area);

    execute format($f$
      create function %1$I.knowledge_search(target uuid, options jsonb) returns jsonb
      language plpgsql stable security definer set search_path = '' as $body$
      declare
        caller record;
        scope_hint jsonb;
        result jsonb;
        mode text := options->>'mode';
        needle text := coalesce(options->>'query','');
        category uuid := (options->>'categoryId')::uuid;
        num integer := least(coalesce((options->>'limit')::integer,5),20)+1;
        skip integer := coalesce((options->>'offset')::integer,0);
      begin
        if mode='spaces' then
          with allowed as materialized (
            select * from %1$I.knowledge_scopes() where rights && array['read','suggest']
          ), spaces as (
            select s.id as "spaceId",s.name,('read'=any(p.rights)) as "canRead",
              ('suggest'=any(p.rights)) as "canSuggest",
              (p.rights @> array['suggest','release_internal']) as "canRelease"
              from allowed p join %1$I.knowledge_spaces s on s.id=p.target_id
              where strpos(lower(s.name),lower(needle))>0 order by lower(s.name),s.id limit num offset skip
          )
          select (select jsonb_agg(a order by a.target_id) from allowed a),
                 (select jsonb_agg(s) from spaces s) into scope_hint,result;
        else
          select * into caller from %1$I.knowledge_scopes() where target_id=target and
            (case when mode='targets' then 'suggest' else 'read' end)=any(rights);
          if not found then return jsonb_build_object('error','not_found'); end if;
          scope_hint := to_jsonb(caller);
          if mode='targets' then
            select jsonb_agg(k) into result from (
              select c.id as "categoryId",c.name,c."parentId",p.name as "parentName"
              from %1$I.space_categories c left join %1$I.space_categories p on c."parentId"=p.id
              where c."spaceId"=target and (category is null or c."parentId"=category)
                and strpos(lower(c.name),lower(needle))>0
              order by coalesce(p."sortOrder",c."sortOrder"),coalesce(p.id,c.id),
                c."parentId" nulls first,c."sortOrder",c.id limit num offset skip
            ) k;
          elsif mode='articles' then
            with visible as materialized (
              select v."itemId",v.id as "revisionId",v.title,v.description,v.tags,v."serializedContent",
                v."categoryId",c.name as "categoryName",p.name as "parentName"
              from %1$I.knowledge_releases r
              join %1$I.knowledge_revisions v on v.id=r."revisionId"
              left join %1$I.space_categories c on c.id=v."categoryId"
              left join %1$I.space_categories p on p.id=c."parentId"
              where r."spaceId"=target and (category is null or category in (c.id,c."parentId"))
                and v.tags @> array(select jsonb_array_elements_text(options->'tags'))
            ), ranked as materialized (
              select "itemId","revisionId",title,description,tags,"categoryId","categoryName","parentName",
                %1$I.knowledge_score(needle,title,description,tags,"serializedContent") as relevance from visible
            )
            select jsonb_agg(hit) into result from (
              select * from ranked where relevance>0 order by relevance desc,"itemId" limit num offset skip
            ) hit;
          else return jsonb_build_object('error','invalid'); end if;
        end if;
        return jsonb_build_object('scope',scope_hint,'rows',coalesce(result,'[]'::jsonb));
      end
      $body$
    $f$,area);

    execute format($f$
      create function %1$I.knowledge_article(target uuid, article uuid) returns jsonb
      language sql stable security definer set search_path = '' as $body$
        select jsonb_build_object('itemId',v."itemId",'revisionId',v.id,'title',v.title,
          'description',v.description,'tags',v.tags,'categoryId',v."categoryId",'markdown',v."serializedContent")
          from %1$I.knowledge_scopes() p
          join %1$I.knowledge_releases r on r."spaceId"=p.target_id
          join %1$I.knowledge_revisions v on v.id=r."revisionId"
          where p.target_id=target and 'read'=any(p.rights) and r."itemId"=article
      $body$
    $f$,area);
    foreach helper in array array['knowledge_score(text,text,text,text[],text)',
      'knowledge_search(uuid,jsonb)','knowledge_article(uuid,uuid)'] loop
      execute format('revoke all on function %I.%s from public,anon,authenticated,service_role,
        bv_vault_dev_reader,bv_vault_prod_reader,bv_vault_dev_writer,bv_vault_prod_writer',area,helper);
    end loop;
    execute format('grant execute on function %1$I.knowledge_search(uuid,jsonb),
      %1$I.knowledge_article(uuid,uuid) to %2$I,%3$I',area,human,agent);
  end loop;
end
$retrieval$;
