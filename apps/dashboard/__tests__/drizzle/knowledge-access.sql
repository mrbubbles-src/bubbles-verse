-- Catalog checks for server roles and the functions used by their policies.
do $checks$
declare
  area text;
  other_area text;
  actor text;
  app_role text;
  role_prefix text;
  reader text;
  manager text;
  proc regprocedure;
  rel regclass;
begin
  foreach area in array array['coding_vault_dev','coding_vault_prod'] loop
    role_prefix := 'bv_' || replace(area,'coding_','') || '_knowledge_';
    reader := role_prefix || 'reader';
    manager := role_prefix || 'manager';
    foreach actor in array array[reader,manager,role_prefix||'contributor',role_prefix||'agent'] loop
      if not exists (select 1 from pg_roles where rolname=actor and not rolcanlogin
          and not rolinherit and not rolbypassrls and not rolsuper and not rolcreaterole
          and not rolcreatedb and not rolreplication)
        or exists (select 1 from pg_auth_members where member=actor::regrole)
        or not has_schema_privilege(actor,area,'usage')
        or has_schema_privilege(actor,area,'create')
        or has_function_privilege(actor,'private.knowledge_actor()','execute')
      then raise exception 'Unexpected knowledge principal %',actor; end if;
      foreach other_area in array array['private','coding_vault_prod','coding_vault_dev',
        'blog_prod','blog_dev','website_dev','website_prod'] loop
        if area<>other_area and has_schema_privilege(actor,other_area,'usage')
        then raise exception 'Cross-scope access for %',actor; end if;
      end loop;
      foreach app_role in array array['anon','authenticated','service_role','bv_author_card_reader',
          'bv_vault_dev_reader','bv_vault_dev_writer','bv_vault_prod_reader','bv_vault_prod_writer'] loop
        if pg_has_role(app_role,actor,'member') then raise exception 'Unintended role membership'; end if;
        for proc in select oid from pg_proc where pronamespace=area::regnamespace and proname like 'knowledge_%' loop
          if has_function_privilege(app_role,proc,'execute') then raise exception 'Exposed function %',proc; end if;
        end loop;
      end loop;
      for rel in select oid from pg_class where relnamespace=area::regnamespace and relkind='r' loop
        if has_table_privilege(actor,rel,'truncate,trigger,references,maintain')
          or has_any_column_privilege(actor,rel,'references')
          or (actor not in (reader,manager) and (has_any_column_privilege(actor,rel,'select,insert,update')
                                                 or has_table_privilege(actor,rel,'delete')))
          or (actor=reader and (has_any_column_privilege(actor,rel,'insert,update')
                              or has_table_privilege(actor,rel,'delete')))
        then raise exception 'Unexpected write privileges on %',rel; end if;
      end loop;
      for rel in select oid from pg_class where relnamespace=area::regnamespace and relname in
          ('knowledge_owner','knowledge_items','knowledge_references','content_items','vault_categories','vault_entries','content_item_tags') loop
        if has_any_column_privilege(actor,rel,'select,insert,update') or has_table_privilege(actor,rel,'delete')
        then raise exception 'Independent application table exposed to %',actor; end if;
      end loop;
    end loop;
    if has_function_privilege(role_prefix||'agent',area||'.knowledge_issue(uuid,text,text,text,integer,jsonb)','execute')
      or has_function_privilege(role_prefix||'agent',area||'.knowledge_revoke(uuid)','execute')
      or has_function_privilege(role_prefix||'agent',area||'.knowledge_reference_action(uuid,uuid,jsonb)','execute')
      or has_function_privilege(role_prefix||'agent',area||'.knowledge_restrict(uuid,uuid,text)','execute')
      or has_function_privilege(role_prefix||'agent',area||'.knowledge_credential_history(uuid,integer)','execute')
      or has_function_privilege(role_prefix||'agent',area||'.knowledge_set_release(uuid,uuid,boolean)','execute')
      or has_function_privilege(role_prefix||'agent',area||'.knowledge_credentials_for(uuid)','execute')
      or has_function_privilege(role_prefix||'agent',area||'.knowledge_issue_public(uuid,text,text,text,integer,jsonb,text[])','execute')
      or has_function_privilege(role_prefix||'agent',area||'.knowledge_published(text)','execute')
      or has_function_privilege(role_prefix||'agent',area||'.knowledge_public_owner()','execute')
      or has_function_privilege(role_prefix||'agent',area||'.knowledge_public_inbox(jsonb)','execute')
      or has_function_privilege(role_prefix||'agent',area||'.knowledge_public_history(uuid,jsonb)','execute')
      or has_function_privilege(role_prefix||'agent',area||'.knowledge_public_preview(uuid)','execute')
      or has_function_privilege(role_prefix||'agent',area||'.knowledge_public_publish(uuid,uuid,text)','execute')
      or has_function_privilege(role_prefix||'agent',area||'.knowledge_decide(uuid,uuid,uuid,text,text,jsonb)','execute')
      or has_function_privilege(role_prefix||'agent',area||'.knowledge_review_page(uuid,jsonb)','execute')
      or has_function_privilege(role_prefix||'agent',area||'.knowledge_recover(uuid,uuid,uuid,uuid,text)','execute')
      or has_function_privilege(role_prefix||'contributor',area||'.knowledge_authenticate()','execute')
      or has_any_column_privilege(manager,area||'.knowledge_revisions','select,insert,update')
      or has_any_column_privilege(manager,area||'.knowledge_releases','select,insert,update')
      or has_table_privilege(manager,area||'.knowledge_releases','delete')
      or has_any_column_privilege(reader,area||'.space_memberships','select')
      or has_any_column_privilege(reader,area||'.space_grants','select')
      or has_column_privilege(reader,area||'.knowledge_revisions','editorContent','select')
      or has_column_privilege(reader,area||'.knowledge_revisions','bodyTerms','select')
      or has_column_privilege(reader,area||'.knowledge_revisions','sources','select')
      or has_column_privilege(reader,area||'.knowledge_revisions','baseRevisionId','select')
      or has_column_privilege(reader,area||'.knowledge_revisions','createdByMembershipId','select')
      or has_column_privilege(manager,area||'.space_categories','spaceId','update')
      or has_column_privilege(manager,area||'.space_memberships','authUserId','update')
    then raise exception 'Unexpected content or administration rights in %',area; end if;
    foreach actor in array array[role_prefix||'agent',role_prefix||'contributor'] loop
      if has_function_privilege(actor,area||'.knowledge_review_document(uuid,uuid)','execute')
        or has_function_privilege(actor,area||'.knowledge_score(text,text,text,text[],text)','execute')
        or has_function_privilege(actor,area||'.knowledge_score(text,text,text,text[],text,tsvector)','execute')
        or has_function_privilege(actor,area||'.knowledge_append(uuid,uuid,uuid,uuid,jsonb)','execute')
        or has_function_privilege(actor,area||'.knowledge_release(uuid,uuid,uuid,uuid)','execute')
        or has_function_privilege(actor,area||'.knowledge_lock(uuid,text[])','execute')
        then raise exception 'Internal write or read helper exposed to %',actor; end if;
    end loop;
  end loop;
end
$checks$;
