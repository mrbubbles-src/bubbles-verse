-- Walk the existing private proposal chain. Attribution in the public editorial
-- tables stays independent of the people and credentials recorded here.
do $history$
declare
  area text;
  human text;
begin
  foreach area in array array['coding_vault_dev','coding_vault_prod'] loop
    human := 'bv_' || replace(area,'coding_','') || '_knowledge_contributor';
    execute format($f$
      create function %1$I.knowledge_public_history(proposal uuid, options jsonb) returns jsonb
      language plpgsql stable security definer set search_path = '' as $body$
      declare
        entry record;
        revision uuid := (options->>'revisionId')::uuid;
        page_size integer := least(greatest(coalesce((options->>'limit')::int,20),1),50);
        result jsonb;
        following uuid;
      begin
        if %1$I.knowledge_public_owner() is null then
          return jsonb_build_object('error','not_found');
        end if;
        select p.* into entry from %1$I.publication_proposals p where p.id=proposal;
        if not found then return jsonb_build_object('error','not_found'); end if;

        if options->>'action'='history' then
          -- A page continues at an immutable predecessor. New edits do not
          -- reorder the remaining rows, even with equal transaction timestamps.
          with recursive trail as (
            select v.id,v."previousId",1 as depth from %1$I.publication_versions v
              where v."proposalId"=proposal and v.id=coalesce(revision,entry."candidateId")
            union all
            select p.id,p."previousId",t.depth+1 from trail t
              join %1$I.publication_versions p on p.id=t."previousId" and p."proposalId"=proposal
              where t.depth<page_size
          )
          select jsonb_agg(jsonb_build_object('revisionId',v.id,'previousRevisionId',v."previousId",
              'actorId',v."actorId",'createdAt',v."createdAt",'title',v.document->>'title',
              'articleType',v.document->>'articleType',
              'credentialId',case when v.id=entry."originalId" then entry."credentialId" end)
              order by t.depth),
            (array_agg(t."previousId" order by t.depth desc))[1]
            into result,following
            from trail t join %1$I.publication_versions v on v.id=t.id and v."proposalId"=proposal;
          if result is null then return jsonb_build_object('error','not_found'); end if;
          return jsonb_build_object('proposalId',proposal,'candidateRevisionId',entry."candidateId",
            'status',entry.status,'decidedBy',entry."decidedBy",'decisionNote',entry."decisionNote",
            'decidedAt',case when entry."decidedBy" is not null then entry."updatedAt" end,
            'publishedItemId',entry."publishedItemId",'revisions',result,'nextRevisionId',following);
        elsif options->>'action'='compare' then
          with versions as not materialized (
            select v.id,v."previousId",jsonb_build_object('revisionId',v.id,
              'title',v.document->>'title','description',v.document->>'description',
              'markdown',v.document->>'markdown','tags',v.document->'tags',
              'categoryId',v.document->>'categoryId','slug',v.document->>'slug',
              'articleType',v.document->>'articleType') as edition
            from %1$I.publication_versions v where v."proposalId"=proposal
          )
          select jsonb_build_object('proposalId',proposal,'selected',v.edition,'previous',p.edition)
            into result from versions v left join versions p on p.id=v."previousId"
            where v.id=revision;
          if not found then return jsonb_build_object('error','not_found'); end if;
          return result;
        end if;
        return jsonb_build_object('error','invalid');
      end
      $body$
    $f$,area);
    execute format('revoke all on function %I.knowledge_public_history(uuid,jsonb) from public,
      anon,authenticated,service_role,supabase_auth_admin,bv_author_card_reader,
      bv_vault_dev_reader,bv_vault_prod_reader,bv_vault_dev_writer,bv_vault_prod_writer',area);
    execute format('grant execute on function %I.knowledge_public_history(uuid,jsonb) to %I',area,human);
  end loop;
end
$history$;
