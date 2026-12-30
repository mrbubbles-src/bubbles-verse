-- Browser-only review and recovery. No agent role can invoke these functions.
do $review$
declare
  area text;
  human text;
  helper text;
begin
  foreach area in array array['coding_vault_dev','coding_vault_prod'] loop
    human := 'bv_' || replace(area,'coding_','') || '_knowledge_contributor';

    execute format($f$
      create function %1$I.knowledge_decide(target uuid, proposal uuid, expected uuid,
        decision text, feedback text, doc jsonb) returns jsonb
      language plpgsql security definer set search_path = '' as $body$
      declare
        caller record;
        entry record;
        current_revision uuid;
        next_revision uuid;
        next_status text;
        event_type text;
        reviewer boolean;
      begin
        select * into caller from %1$I.knowledge_lock(target,array['read']);
        if not found or caller.key_id is not null then return jsonb_build_object('error','not_found'); end if;
        reviewer := 'review'=any(caller.rights);
        select p.*,v."baseRevisionId" as basis into entry from %1$I.knowledge_proposals p
          join %1$I.knowledge_revisions v on v.id=p."candidateRevisionId"
          where p."spaceId"=target and p.id=proposal and (reviewer or
            (p."submittedByMembershipId"=caller.member_id and decision='revise'
              and 'suggest'=any(caller.rights) and p.status='changes_requested'));
        if not found or (decision='accept' and not 'release_internal'=any(caller.rights))
          or (decision='revise' and not ('edit'=any(caller.rights) or
            (entry."submittedByMembershipId"=caller.member_id and entry.status='changes_requested'
              and 'suggest'=any(caller.rights)))) then
          return jsonb_build_object('error','not_found');
        end if;
        if entry."candidateRevisionId" is distinct from expected
            or entry.status not in ('pending_review','changes_requested')
            or (decision in ('accept','request_changes') and entry.status<>'pending_review')
          then return jsonb_build_object('error','conflict'); end if;
        select "revisionId" into current_revision from %1$I.knowledge_releases where "itemId"=entry."itemId";
        if decision<>'reject' and entry.basis is distinct from current_revision
          then return jsonb_build_object('error','conflict'); end if;
        next_revision := expected;
        case decision
          when 'accept' then
            next_status := 'accepted';
            perform %1$I.knowledge_release(target,entry."itemId",caller.member_id,expected);
          when 'reject' then next_status := 'rejected';
          when 'request_changes' then next_status := 'changes_requested';
          when 'revise' then
            if doc->>'categoryId' is not null and not exists(select from %1$I.space_categories
              where "spaceId"=target and id=(doc->>'categoryId')::uuid)
              then return jsonb_build_object('error','not_found'); end if;
            next_status := 'pending_review';
            next_revision := %1$I.knowledge_append(target,entry."itemId",caller.member_id,entry.basis,doc);
          else return jsonb_build_object('error','invalid');
        end case;
        event_type := case when decision='revise' then 'revised' else next_status end;
        update %1$I.knowledge_proposals set "candidateRevisionId"=next_revision,status=next_status,
          "updatedAt"=clock_timestamp() where id=proposal;
        insert into %1$I.knowledge_events("spaceId","itemId","revisionId","proposalId","actorMembershipId",event,note)
          values(target,entry."itemId",next_revision,proposal,caller.member_id,event_type,feedback);
        return jsonb_build_object('itemId',entry."itemId",'proposalId',proposal,'revisionId',next_revision,'status',next_status);
      end
      $body$
    $f$,area);

    -- Restoration copies a previously released document into a new revision.
    -- A rejected or pending candidate is never eligible for this operation.
    execute format($f$
      create function %1$I.knowledge_recover(target uuid, article uuid, expected uuid,
        previous uuid, reason text) returns jsonb
      language plpgsql security definer set search_path = '' as $body$
      declare
        caller record;
        current_revision uuid;
        doc jsonb;
        revision uuid;
        action text;
      begin
        select * into caller from %1$I.knowledge_lock(target,array['read','review','release_internal']);
        if not found or caller.key_id is not null then return jsonb_build_object('error','not_found'); end if;
        select "revisionId" into current_revision from %1$I.knowledge_releases
          where "spaceId"=target and "itemId"=article;
        if current_revision is null and not exists(select from %1$I.knowledge_events
          where "spaceId"=target and "itemId"=article and event='withdrawn')
          then return jsonb_build_object('error','not_found'); end if;
        if current_revision is distinct from expected or previous is not distinct from current_revision
          then return jsonb_build_object('error','conflict'); end if;
        if previous is null then
          action := 'withdrawn';
          revision := current_revision;
          delete from %1$I.knowledge_releases where "itemId"=article;
        else
          select to_jsonb(v) into doc from %1$I.knowledge_revisions v
            where v."spaceId"=target and v."itemId"=article and v.id=previous and exists(
              select from %1$I.knowledge_events where "revisionId"=v.id
              and event in ('released_internal','accepted','restored','withdrawn'));
          if not found then return jsonb_build_object('error','not_found'); end if;
          action := 'restored';
          revision := %1$I.knowledge_append(target,article,caller.member_id,coalesce(current_revision,previous),doc);
          perform %1$I.knowledge_release(target,article,caller.member_id,revision);
        end if;
        insert into %1$I.knowledge_events("spaceId","itemId","revisionId","actorMembershipId",event,note)
          values(target,article,revision,caller.member_id,action,reason);
        return jsonb_build_object('itemId',article,'revisionId',revision,'status',action);
      end
      $body$
    $f$,area);

    execute format($f$
      create function %1$I.knowledge_review_document(target uuid, revision uuid) returns jsonb
      language sql stable security definer set search_path = '' as $body$
        select jsonb_build_object('revisionId',v.id,'baseRevisionId',v."baseRevisionId",
          'categoryId',v."categoryId",'title',v.title,'description',v.description,'markdown',v."serializedContent",
          'editorContent',v."editorContent",'tags',v.tags,'sources',v.sources,'createdAt',v."createdAt")
          from %1$I.knowledge_revisions v where v."spaceId"=target and v.id=revision
      $body$
    $f$,area);

    execute format($f$
      create function %1$I.knowledge_review_page(target uuid, options jsonb) returns jsonb
      language plpgsql stable security definer set search_path = '' as $body$
      declare
        caller record;
        reviewer boolean;
        result jsonb;
        entry record;
        kind text := options->>'action';
        skip integer := coalesce((options->>'offset')::integer,0);
        page_size integer := least(coalesce((options->>'limit')::integer,20),50);
      begin
        select * into caller from %1$I.knowledge_scopes() where target_id=target and 'read'=any(rights);
        if not found or caller.key_id is not null then return jsonb_build_object('error','not_found'); end if;
        reviewer := 'review'=any(caller.rights);
        if not reviewer and (not 'suggest'=any(caller.rights) or kind not in ('mine','proposal')) then
          return jsonb_build_object('error','not_found');
        end if;
        if kind in ('mine','inbox') then
          select jsonb_agg(to_jsonb(rowset)) into result from (
            select p.id as "proposalId",p."itemId",p."candidateRevisionId",p."submittedRevisionId",p.status,
              v.title,v.description,p."createdAt",p."updatedAt",
              case when reviewer then p."credentialId" end as "credentialId",
              p."submittedByMembershipId"
            from %1$I.knowledge_proposals p join %1$I.knowledge_revisions v on v.id=p."candidateRevisionId"
            where p."spaceId"=target and (kind='inbox' or p."submittedByMembershipId"=caller.member_id)
              and (options->>'status' is null or p.status=options->>'status')
            order by p."updatedAt" desc,p.id desc limit page_size offset skip
          ) rowset;
          return jsonb_build_object('proposals',coalesce(result,'[]'::jsonb));
        elsif kind='proposal' then
          select p.*,v."baseRevisionId" as basis,r."revisionId" as current_revision into entry
            from %1$I.knowledge_proposals p join %1$I.knowledge_revisions v on v.id=p."candidateRevisionId"
            left join %1$I.knowledge_releases r on r."itemId"=p."itemId"
            where p."spaceId"=target and p.id=(options->>'proposalId')::uuid
              and (reviewer or p."submittedByMembershipId"=caller.member_id);
          if not found then return jsonb_build_object('error','not_found'); end if;
          return jsonb_build_object('proposalId',entry.id,'itemId',entry."itemId",'status',entry.status,
            'reason',entry.reason,'submittedByMembershipId',entry."submittedByMembershipId",
            'credentialId',case when reviewer then entry."credentialId" end,
            'original',%1$I.knowledge_review_document(target,entry."submittedRevisionId"),
            'candidate',%1$I.knowledge_review_document(target,entry."candidateRevisionId"),
            'base',case when reviewer then %1$I.knowledge_review_document(target,entry.basis) end,
            'currentRevisionId',entry.current_revision,
            'feedback',(select jsonb_agg(x order by x."createdAt",x.id) from (
              select e.id,e.event,e.note,e."createdAt" from %1$I.knowledge_events e
              where e."proposalId"=entry.id and e.note is not null order by e."createdAt" desc,e.id desc limit 50
            ) x));
        elsif kind='history' then
          select jsonb_agg(to_jsonb(rowset)) into result from (
            select e.id as "eventId",e."itemId",e."revisionId",e."proposalId",e."actorMembershipId",
              e."credentialId",e.event,e.note,e."createdAt",v.title,v."baseRevisionId"
            from %1$I.knowledge_events e join %1$I.knowledge_revisions v on v.id=e."revisionId"
            where e."spaceId"=target and (options->>'itemId' is null or e."itemId"=(options->>'itemId')::uuid)
              and (options->>'credentialId' is null or e."credentialId"=(options->>'credentialId')::uuid)
              and (options->>'since' is null or e."createdAt">=(options->>'since')::timestamptz)
              and (options->>'until' is null or e."createdAt"<(options->>'until')::timestamptz)
              and (not coalesce((options->>'directOnly')::boolean,false) or e.event='released_internal')
            order by e."createdAt" desc,e.id desc limit page_size offset skip
          ) rowset;
          return jsonb_build_object('events',coalesce(result,'[]'::jsonb));
        elsif kind='compare' then
          select e."itemId",e."revisionId",v."baseRevisionId",r."revisionId" as current_revision into entry
            from %1$I.knowledge_events e join %1$I.knowledge_revisions v on v.id=e."revisionId"
            left join %1$I.knowledge_releases r on r."itemId"=e."itemId"
            where e."spaceId"=target and e.id=(options->>'eventId')::uuid;
          if not found then return jsonb_build_object('error','not_found'); end if;
          return jsonb_build_object('itemId',entry."itemId",'currentRevisionId',entry.current_revision,
            'base',%1$I.knowledge_review_document(target,entry."baseRevisionId"),
            'revision',%1$I.knowledge_review_document(target,entry."revisionId"));
        end if;
        return jsonb_build_object('error','invalid');
      end
      $body$
    $f$,area);

    foreach helper in array array['knowledge_decide(uuid,uuid,uuid,text,text,jsonb)',
      'knowledge_recover(uuid,uuid,uuid,uuid,text)','knowledge_review_document(uuid,uuid)',
      'knowledge_review_page(uuid,jsonb)'] loop
      execute format('revoke all on function %I.%s from public,anon,authenticated,service_role,
        bv_vault_dev_reader,bv_vault_prod_reader,bv_vault_dev_writer,bv_vault_prod_writer',area,helper);
      if helper<>'knowledge_review_document(uuid,uuid)' then
        execute format('grant execute on function %I.%s to %I',area,helper,human);
      end if;
    end loop;
  end loop;
end
$review$;
