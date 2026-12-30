-- The space row is the serialization point for membership, archive, review
-- and release. A credential operation already holds its credential lock.
do $submissions$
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
      create function %1$I.knowledge_lock(target uuid, needed text[])
      returns table(member_id uuid,key_id uuid,rights text[])
      language plpgsql security definer set search_path = '' as $body$
      begin
        if not exists(select from %1$I.knowledge_scopes() p
          where p.target_id=target and p.rights @> needed) then return; end if;
        perform 1 from %1$I.knowledge_spaces where id=target for update;
        return query select p.member_id,p.key_id,p.rights from %1$I.knowledge_scopes() p
          where p.target_id=target and p.rights @> needed;
      end
      $body$
    $f$,area);

    -- Only trusted functions call these helpers. Applications cannot insert
    -- arbitrary revisions or move a release pointer themselves.
    execute format($f$
      create function %1$I.knowledge_append(target uuid, article uuid, actor uuid, basis uuid, doc jsonb)
      returns uuid language plpgsql security definer set search_path = '' as $body$
      declare revision uuid;
      begin
        insert into %1$I.knowledge_revisions("spaceId","itemId","createdByMembershipId","baseRevisionId",
          "categoryId",title,description,"serializedContent","editorContent",tags,sources)
          values(target,article,actor,basis,(doc->>'categoryId')::uuid,doc->>'title',doc->>'description',
            doc->>'serializedContent',doc->'editorContent',
            array(select jsonb_array_elements_text(doc->'tags')),
            array(select jsonb_array_elements_text(doc->'sources')))
          returning id into revision;
        return revision;
      end
      $body$
    $f$,area);

    execute format($f$
      create function %1$I.knowledge_release(target uuid, article uuid, actor uuid, revision uuid)
      returns void language sql security definer set search_path = '' as $body$
        insert into %1$I.knowledge_releases("spaceId","itemId","revisionId","releasedByMembershipId","releasedAt")
          values(target,article,revision,actor,clock_timestamp())
        on conflict ("itemId") do update set "revisionId"=excluded."revisionId",
          "releasedByMembershipId"=excluded."releasedByMembershipId","releasedAt"=excluded."releasedAt"
      $body$
    $f$,area);

    -- Check admission before disclosing a retry or the current source for
    -- a section change. Only the server uses the source to preserve editor blocks.
    execute format($f$
      create function %1$I.knowledge_prepare(target uuid, request_id uuid, payload text, article uuid, basis uuid)
      returns jsonb language plpgsql security definer set search_path = '' as $body$
      declare
        caller record;
        receipt record;
        source record;
      begin
        select * into caller from %1$I.knowledge_lock(target,case when article is null
          then array['suggest'] else array['read','suggest'] end);
        if not found then return jsonb_build_object('error','not_found'); end if;
        if (article is null)<>(basis is null) then return jsonb_build_object('error','invalid'); end if;
        select * into receipt from %1$I.knowledge_proposals p
          where p."submittedByMembershipId"=caller.member_id
          and p."credentialId" is not distinct from caller.key_id and p."requestId"=request_id;
        if found then
          if receipt."payloadHash"<>payload then return jsonb_build_object('error','conflict'); end if;
          return jsonb_build_object('receipt',jsonb_build_object('proposalId',receipt.id,'itemId',receipt."itemId",
            'revisionId',receipt."submittedRevisionId",'status',case when receipt.status='released_internal'
              then 'released_internal' else 'pending_review' end));
        end if;
        if article is null then return '{}'::jsonb; end if;
        select v.id,v."serializedContent",v."editorContent" into source
          from %1$I.knowledge_releases r join %1$I.knowledge_revisions v on v.id=r."revisionId"
          where r."spaceId"=target and r."itemId"=article;
        if not found then return jsonb_build_object('error','not_found'); end if;
        if source.id<>basis then return jsonb_build_object('error','conflict'); end if;
        return jsonb_build_object('source',to_jsonb(source));
      end
      $body$
    $f$,area);

    execute format($f$
      create function %1$I.knowledge_submit(target uuid, request_id uuid, payload text, article uuid, basis uuid,
        intent text, reason text, doc jsonb) returns jsonb
      language plpgsql security definer set search_path = '' as $body$
      declare
        caller record;
        prepared jsonb;
        proposal uuid;
        revision uuid;
        state text;
      begin
        prepared := %1$I.knowledge_prepare(target,request_id,payload,article,basis);
        if prepared ? 'error' or prepared ? 'receipt' then return prepared; end if;
        select * into caller from %1$I.knowledge_scopes() where target_id=target
          and 'suggest'=any(rights) and (article is null or 'read'=any(rights));
        if not found then return jsonb_build_object('error','not_found'); end if;
        state := case when intent='internal_if_allowed' and 'release_internal'=any(caller.rights)
          then 'released_internal' else 'pending_review' end;
        if article is null then
          if doc->>'categoryId' is not null and not exists(
            select from %1$I.space_categories where "spaceId"=target and id=(doc->>'categoryId')::uuid
          ) then return jsonb_build_object('error','not_found'); end if;
          insert into %1$I.knowledge_items("spaceId","authorMembershipId")
            values(target,caller.member_id) returning id into article;
        else
          -- A section update cannot move the article or replace its metadata.
          select doc || jsonb_build_object('title',v.title,'description',v.description,'categoryId',v."categoryId",
            'tags',v.tags,'sources',v.sources) into doc from %1$I.knowledge_revisions v where v.id=basis;
        end if;
        revision := %1$I.knowledge_append(target,article,caller.member_id,basis,doc);
        insert into %1$I.knowledge_proposals("spaceId","itemId","submittedRevisionId","candidateRevisionId",
          "submittedByMembershipId","credentialId","requestId","payloadHash",reason,status)
          values(target,article,revision,revision,caller.member_id,caller.key_id,request_id,payload,reason,state)
          returning id into proposal;
        if state='released_internal' then
          perform %1$I.knowledge_release(target,article,caller.member_id,revision);
        end if;
        insert into %1$I.knowledge_events("spaceId","itemId","revisionId","proposalId","actorMembershipId",
          "credentialId",event)
          values(target,article,revision,proposal,caller.member_id,caller.key_id,
            case when state='released_internal' then state else 'submitted' end);
        return jsonb_build_object('receipt',jsonb_build_object(
          'proposalId',proposal,'itemId',article,'revisionId',revision,'status',state));
      end
      $body$
    $f$,area);

    foreach helper in array array['knowledge_lock(uuid,text[])','knowledge_append(uuid,uuid,uuid,uuid,jsonb)',
      'knowledge_release(uuid,uuid,uuid,uuid)','knowledge_prepare(uuid,uuid,text,uuid,uuid)',
      'knowledge_submit(uuid,uuid,text,uuid,uuid,text,text,jsonb)'] loop
      execute format('revoke all on function %I.%s from public,anon,authenticated,service_role,
        bv_vault_dev_reader,bv_vault_prod_reader,bv_vault_dev_writer,bv_vault_prod_writer',area,helper);
    end loop;
    execute format('grant execute on function %1$I.knowledge_prepare(uuid,uuid,text,uuid,uuid),
      %1$I.knowledge_submit(uuid,uuid,text,uuid,uuid,text,text,jsonb) to %2$I,%3$I',area,human,agent);
  end loop;
end
$submissions$;
