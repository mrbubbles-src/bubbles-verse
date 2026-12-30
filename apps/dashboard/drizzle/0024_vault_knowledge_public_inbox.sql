-- Public proposals are distinct documents. Agent submission has no path to
-- content_items, vault_entries, publication status, or even a draft website URL.
do $public_inbox$
declare
  area text;
  agent text;
  helper text;
begin
  foreach area in array array['coding_vault_dev','coding_vault_prod'] loop
    agent := 'bv_' || replace(area,'coding_','') || '_knowledge_agent';

    -- The private editor state is exclusively for the trusted server's section
    -- patcher. It is never included in the agent's read responses or receipt.
    execute format($f$
      create function %1$I.knowledge_public_prepare(request_id uuid, payload text, article text, basis text)
      returns jsonb language plpgsql stable security definer set search_path = '' as $body$
      declare
        caller record;
        receipt record;
        source jsonb;
      begin
        select * into caller from %1$I.knowledge_public_principal(case when article is null
          then array['suggest'] else array['read','suggest'] end);
        if not found then return jsonb_build_object('error','not_found'); end if;
        if (article is null)<>(basis is null) then return jsonb_build_object('error','invalid'); end if;
        select * into receipt from %1$I.publication_proposals p
          where p."credentialId"=caller.key_id and p."requestId"=request_id;
        if found then
          if payload is distinct from receipt."payloadHash" then return jsonb_build_object('error','conflict'); end if;
          return jsonb_build_object('receipt',jsonb_build_object('proposalId',receipt.id,
            'revisionId',receipt."originalId",'status','pending_review'));
        end if;
        if article is null then return '{}'::jsonb; end if;
        select to_jsonb(v)||jsonb_build_object('editorContent',c."editorContent",'serializedContent',c."serializedContent")
          into source from %1$I.knowledge_published(article) v join %1$I.content_items c on v."itemId"=c.id;
        if not found then return jsonb_build_object('error','not_found'); end if;
        if source->>'revisionId' is distinct from basis then return jsonb_build_object('error','conflict'); end if;
        return jsonb_build_object('source',source);
      end
      $body$
    $f$,area);

    execute format($f$
      create function %1$I.knowledge_public_submit(request_id uuid, payload text, article text, basis text,
        reason text, doc jsonb) returns jsonb
      language plpgsql security definer set search_path = '' as $body$
      declare
        caller record;
        prepared jsonb;
        proposal uuid := gen_random_uuid();
        revision uuid;
      begin
        prepared := %1$I.knowledge_public_prepare(request_id,payload,article,basis);
        if prepared ? 'error' or prepared ? 'receipt' then return prepared; end if;
        select * into caller from %1$I.knowledge_public_principal(array['suggest']);
        if not found then return jsonb_build_object('error','not_found'); end if;
        if article is null then
          if doc->>'slug' is not null then return jsonb_build_object('error','invalid'); end if;
          if doc->>'categoryId' is not null and not exists(
            select from %1$I.knowledge_published(null) v
              where v."categoryId"=doc->>'categoryId' and v."parentId" is not null)
            then return jsonb_build_object('error','not_found'); end if;
        else
          doc := doc || jsonb_build_object(
            'articleType',prepared->'source'->'articleType','categoryId',prepared->'source'->'categoryId',
            'title',prepared->'source'->'title','description',prepared->'source'->'description',
            'slug',prepared->'source'->'slug','tags',prepared->'source'->'tags');
        end if;
        insert into %1$I.publication_versions("proposalId","actorId",document)
          values(proposal,caller.user_id,doc) returning id into revision;
        insert into %1$I.publication_proposals(id,"credentialId","requestId","payloadHash",reason,"itemId",
          "baseVersion","originalId","candidateId")
          values(proposal,caller.key_id,request_id,payload,reason,article,basis,revision,revision);
        return jsonb_build_object('receipt',jsonb_build_object('proposalId',proposal,
          'revisionId',revision,'status','pending_review'));
      end
      $body$
    $f$,area);

    foreach helper in array array['knowledge_public_prepare(uuid,text,text,text)',
      'knowledge_public_submit(uuid,text,text,text,text,jsonb)'] loop
      execute format('revoke all on function %I.%s from public,anon,authenticated,service_role,
        bv_vault_dev_reader,bv_vault_prod_reader,bv_vault_dev_writer,bv_vault_prod_writer',area,helper);
      execute format('grant execute on function %I.%s to %I',area,helper,agent);
    end loop;
  end loop;
end
$public_inbox$;
