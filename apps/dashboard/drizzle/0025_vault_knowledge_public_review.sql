-- Only a verified owner session may review an agent's public proposal.
-- Human-created articles retain the existing editor and writer permissions.
do $public_review$
declare
  area text;
  human text;
  helper text;
begin
  foreach area in array array['coding_vault_dev','coding_vault_prod'] loop
    human := 'bv_' || replace(area,'coding_','') || '_knowledge_contributor';

    -- The review tag binds the exact immutable candidate to the public base,
    -- author attribution and current category context. No credentials in it.
    execute format($f$
      create function %1$I.knowledge_public_preview(proposal uuid) returns jsonb
      language plpgsql stable security definer set search_path = '' as $body$
      declare
        actor uuid := %1$I.knowledge_public_owner();
        entry record;
        doc jsonb;
        category jsonb;
        author jsonb;
        current_entry jsonb;
        review_tag text;
      begin
        if actor is null then return jsonb_build_object('error','not_found'); end if;
        select p.*,o.document as original,v.document as candidate into entry
          from %1$I.publication_proposals p
          join %1$I.publication_versions v on v.id=p."candidateId"
          join %1$I.publication_versions o on o.id=p."originalId"
          where p.id=proposal;
        if not found then return jsonb_build_object('error','not_found'); end if;
        doc := entry.candidate;
        if entry."itemId" is not null then
          select to_jsonb(v) into current_entry from %1$I.knowledge_published(entry."itemId") v;
        end if;
        select jsonb_build_object('name',k.name,'slug',k.slug,'parentId',k."parentId",
          'parentName',p.name,'parentSlug',p.slug,'grandparentId',p."parentId",
          'iconKey',coalesce(p."iconKey",k."iconKey"),'sortOrder',k."sortOrder",'parentOrder',p."sortOrder")
          into category from %1$I.vault_categories k left join %1$I.vault_categories p on p.id=k."parentId"
          where k.id=doc->>'categoryId';
        select jsonb_build_object('id',p.id,'displayName',p."displayName",'slug',p.slug) into author
          from public.profiles p where (entry."itemId" is null and p."authUserId"=actor::text)
            or p.id=(select "authorProfileId" from %1$I.content_items
              where id=entry."itemId" and status='published');
        if entry.status='pending_review' and author is not null and category is not null
          and doc->>'slug' is not null and entry."baseVersion" is not distinct from current_entry->>'revisionId' then
          review_tag := encode(sha256(convert_to(jsonb_build_array(actor,proposal,entry."candidateId",doc,
            entry."baseVersion",category,author)::text,'UTF8')),'hex');
        end if;
        return jsonb_build_object('proposalId',proposal,'candidateRevisionId',entry."candidateId",
          'status',entry.status,'credentialId',entry."credentialId",'reason',entry.reason,
          'original',entry.original,'candidate',doc,'baseVersion',entry."baseVersion",
          'current',current_entry,'author',author,'category',category,'reviewTag',review_tag,
          'publishedItemId',entry."publishedItemId",'decisionNote',entry."decisionNote");
      end
      $body$
    $f$,area);

    execute format($f$
      create function %1$I.knowledge_public_inbox(options jsonb) returns jsonb
      language plpgsql security definer set search_path = '' as $body$
      declare
        actor uuid := %1$I.knowledge_public_owner();
        decision text := options->>'action';
        proposal uuid := (options->>'proposalId')::uuid;
        candidate uuid := (options->>'candidateRevisionId')::uuid;
        entry record;
        result jsonb;
      begin
        if actor is null then return jsonb_build_object('error','not_found'); end if;
        if decision='list' then
          select jsonb_agg(items) into result from (
            select p.id as "proposalId",p."candidateId" as "candidateRevisionId",p."itemId",p.status,
              p."credentialId",p."updatedAt",v.document->>'title' as title,v.document->>'articleType' as "articleType"
              from %1$I.publication_proposals p join %1$I.publication_versions v on v.id=p."candidateId"
              where p.status=options->>'status' order by p."updatedAt" desc,p.id desc
              limit least(coalesce((options->>'limit')::integer,20),50) offset coalesce((options->>'offset')::integer,0)
          ) items;
          return jsonb_build_object('proposals',coalesce(result,'[]'::jsonb));
        end if;
        if decision='preview' then return %1$I.knowledge_public_preview(proposal); end if;
        select * into entry from %1$I.publication_proposals where id=proposal for update;
        if not found then return jsonb_build_object('error','not_found'); end if;
        if entry.status<>'pending_review' or entry."candidateId" is distinct from candidate
          then return jsonb_build_object('error','conflict'); end if;
        if decision='reject' then
          update %1$I.publication_proposals set status='rejected',"decidedBy"=actor,
            "decisionNote"=options->>'note',"updatedAt"=clock_timestamp() where id=proposal;
          return jsonb_build_object('status','rejected','proposalId',proposal);
        end if;
        if decision<>'revise' or decision is null then return jsonb_build_object('error','invalid'); end if;
        if not exists(select from %1$I.vault_categories where id=options->'document'->>'categoryId')
          then return jsonb_build_object('error','not_found'); end if;
        insert into %1$I.publication_versions("proposalId","previousId","actorId",document)
          values(proposal,candidate,actor,options->'document') returning id into candidate;
        update %1$I.publication_proposals set "candidateId"=candidate,"updatedAt"=clock_timestamp()
          where id=proposal;
        return jsonb_build_object('proposalId',proposal,'candidateRevisionId',candidate,'status','pending_review');
      end
      $body$
    $f$,area);

    -- One explicit human action. The content is loaded exclusively from the
    -- approved revision, not from the publish command or any internal object.
    execute format($f$
      create function %1$I.knowledge_public_publish(proposal uuid, expected uuid, review_tag text) returns jsonb
      language plpgsql security definer set search_path = '' as $body$
      declare
        actor uuid := %1$I.knowledge_public_owner();
        acting_profile text;
        entry record;
        preview jsonb;
        doc jsonb;
        category jsonb;
        article text;
        prefix text;
        stamp timestamp := clock_timestamp() at time zone 'UTC';
      begin
        if actor is null then return jsonb_build_object('error','not_found'); end if;
        select * into entry from %1$I.publication_proposals where id=proposal for update;
        if not found then return jsonb_build_object('error','not_found'); end if;
        if entry.status<>'pending_review' or entry."candidateId" is distinct from expected
          then return jsonb_build_object('error','conflict'); end if;
        -- Match the writer's category lock before validating the final path.
        lock table %1$I.vault_categories in share mode;
        article := entry."itemId";
        if article is not null then
          perform 1 from %1$I.content_items where id=article and status='published' for update;
          if not found then return jsonb_build_object('error','conflict'); end if;
          perform 1 from %1$I.vault_entries where "contentItemId"=article for update;
          perform 1 from %1$I.content_item_tags where "contentItemId"=article for update;
        end if;
        perform 1 from public.profiles where "authUserId"=actor::text
          or id=(select "authorProfileId" from %1$I.content_items where id=article) order by id for share;
        select id into acting_profile from public.profiles where "authUserId"=actor::text;
        if not found then return jsonb_build_object('error','not_found'); end if;
        preview := %1$I.knowledge_public_preview(proposal);
        if review_tag is null or preview->>'reviewTag' is distinct from review_tag
          then return jsonb_build_object('error','conflict'); end if;
        doc := preview->'candidate';
        category := preview->'category';
        prefix := concat_ws('/',category->>'parentSlug',category->>'slug')||'/';
        if length(doc->>'slug')>240 or length(doc->>'title') not between 1 and 160
          or length(doc->>'description')>240 or category->>'grandparentId' is not null
          or length(doc->>'serializedContent')=0 then return jsonb_build_object('error','invalid'); end if;
        if article is null or preview->'current'->>'slug' is distinct from doc->>'slug'
          or preview->'current'->>'categoryId' is distinct from doc->>'categoryId' then
          if category->>'parentSlug' is null or not starts_with(doc->>'slug',prefix)
            or substr(doc->>'slug',length(prefix)+1) !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
            then return jsonb_build_object('error','invalid'); end if;
        end if;
        if article is null then
          insert into %1$I.content_items("appModuleId","contentType",title,slug,description,status,
            "editorContent","serializedContent","authorProfileId","createdByProfileId","updatedByProfileId","publishedAt")
            select id,'vault_entry',doc->>'title',doc->>'slug',doc->>'description','published',
              doc->'editorContent',doc->>'serializedContent',acting_profile,acting_profile,acting_profile,stamp
              from public.app_modules where slug='vault' returning id into article;
          if not found then return jsonb_build_object('error','not_found'); end if;
          insert into %1$I.vault_entries("contentItemId","primaryCategoryId")
            values(article,doc->>'categoryId');
        else
          update %1$I.content_items set title=doc->>'title',slug=doc->>'slug',description=doc->>'description',
            "editorContent"=doc->'editorContent',"serializedContent"=doc->>'serializedContent',
            "updatedByProfileId"=acting_profile,"updatedAt"=stamp where id=article;
          update %1$I.vault_entries set "primaryCategoryId"=doc->>'categoryId',"updatedAt"=stamp
            where "contentItemId"=article;
          delete from %1$I.content_item_tags where "contentItemId"=article;
        end if;
        insert into %1$I.content_item_tags("contentItemId",tag)
          select article,jsonb_array_elements_text(doc->'tags');
        update %1$I.publication_proposals set status='published',"decidedBy"=actor,
          "publishedItemId"=article,"updatedAt"=clock_timestamp() where id=proposal;
        return jsonb_build_object('proposalId',proposal,'itemId',article,'status','published','slug',doc->>'slug');
      end
      $body$
    $f$,area);

    foreach helper in array array['knowledge_public_preview(uuid)','knowledge_public_inbox(jsonb)',
      'knowledge_public_publish(uuid,uuid,text)'] loop
      execute format('revoke all on function %I.%s from public,anon,authenticated,service_role,
        bv_vault_dev_reader,bv_vault_prod_reader,bv_vault_dev_writer,bv_vault_prod_writer',area,helper);
      if helper<>'knowledge_public_preview(uuid)' then
        execute format('grant execute on function %I.%s to %I',area,helper,human);
      end if;
    end loop;
  end loop;
end
$public_review$;
