-- Run as the migration owner in a rolled-back transaction. Same IDs in both schemas.
do $test$
declare
  area text;
  first_space uuid := gen_random_uuid();
  other_space uuid := gen_random_uuid();
  first_root uuid := gen_random_uuid();
  other_root uuid := gen_random_uuid();
  child uuid := gen_random_uuid();
  foreign_category uuid := gen_random_uuid();
  account uuid := gen_random_uuid();
  membership uuid := gen_random_uuid();
  other_membership uuid := gen_random_uuid();
  item uuid := gen_random_uuid();
  second_item uuid := gen_random_uuid();
  initial uuid := gen_random_uuid();
  next_version uuid := gen_random_uuid();
begin
  foreach area in array array['coding_vault_dev','coding_vault_prod'] loop
    perform set_config('search_path', area || ',pg_catalog', true);
    if current_schema <> area then raise exception 'Unexpected test schema'; end if;
    insert into knowledge_spaces(id,name) values (first_space,'Alpha'),(other_space,'Beta');
    insert into space_categories(id,"spaceId",name,"parentId") values
      (first_root,first_space,'Project A',null), (other_root,first_space,'Project B',null),
      (foreign_category,other_space,'Project A',null),(child,first_space,'App',first_root);
    insert into space_categories("spaceId",name,"parentId") values (first_space,'App',other_root);
    begin
      insert into space_categories("spaceId",name,"parentId") values (first_space,'APP',first_root);
      raise exception 'Duplicate sibling name';
    exception when unique_violation then null; end;
    begin
      insert into space_categories("spaceId",name,"parentId") values (first_space,'Third',child);
      raise exception 'Third category level';
    exception when foreign_key_violation then null; end;
    begin
      update space_categories set "parentId"=foreign_category where id=child;
      raise exception 'Parent in another space';
    exception when foreign_key_violation then null; end;
    begin
      update space_categories set "parentId"=other_root where id=first_root;
      raise exception 'Move introduced a third level';
    exception when foreign_key_violation then null; end;
    begin
      update space_categories set "spaceId"=first_space where id=foreign_category;
      raise exception 'Category changed audience';
    exception when check_violation then null; end;

    insert into space_memberships(id,"spaceId","authUserId","githubProviderId") values
      (membership,first_space,account,'1001'),(other_membership,other_space,account,'1001');
    begin
      insert into space_memberships("spaceId","authUserId","githubProviderId") values (first_space,account,'1001');
      raise exception 'Duplicate active membership';
    exception when unique_violation then null; end;
    begin
      insert into space_grants values (membership,'publish_public');
      raise exception 'Space grant enabled public publication';
    exception when check_violation then null; end;
    insert into space_grants values (membership,'read');
    insert into knowledge_items(id,"spaceId","authorMembershipId") values
      (item,first_space,membership),(second_item,first_space,membership);
    begin
      insert into knowledge_items("spaceId","authorMembershipId") values (other_space,membership);
      raise exception 'Author in another space';
    exception when foreign_key_violation then null; end;
    insert into knowledge_revisions(id,"spaceId","itemId","createdByMembershipId","categoryId",title,"editorContent","serializedContent")
      values(initial,first_space,item,membership,child,'First','{"blocks":[]}','One');
    begin
      insert into knowledge_revisions("spaceId","itemId","createdByMembershipId","categoryId",title,"editorContent","serializedContent")
        values(first_space,item,membership,foreign_category,'Wrong','{"blocks":[]}','Body');
      raise exception 'Revision escaped its category scope';
    exception when foreign_key_violation then null; end;
    begin
      insert into knowledge_revisions("spaceId","itemId","createdByMembershipId","baseRevisionId",title,"editorContent","serializedContent")
        values(first_space,second_item,membership,initial,'Wrong','{"blocks":[]}','Body');
      raise exception 'Base from another item';
    exception when foreign_key_violation then null; end;
    begin
      update knowledge_revisions set title='Replacement' where id=initial;
      raise exception 'Mutable history';
    exception when check_violation then null; end;
    begin
      delete from knowledge_revisions where id=initial;
      raise exception 'Deleted history';
    exception when check_violation then null; end;
    insert into knowledge_revisions(id,"spaceId","itemId","baseRevisionId","createdByMembershipId",title,"editorContent","serializedContent")
      values (next_version,first_space,item,initial,membership,'Second','{"blocks":[]}','Two');
    insert into knowledge_releases("spaceId","itemId","revisionId","releasedByMembershipId")
      values (first_space,item,initial,membership);
    begin
      update knowledge_releases set "itemId"=second_item where "itemId"=item;
      raise exception 'Released another item';
    exception when foreign_key_violation then null; end;
    begin
      update knowledge_releases set "releasedByMembershipId"=other_membership where "itemId"=item;
      raise exception 'Release by unrelated membership';
    exception when foreign_key_violation then null; end;
    update knowledge_releases set "revisionId"=next_version where "itemId"=item;
    if (select count(*) from knowledge_revisions where "itemId"=item) <> 2
      then raise exception 'Pointer change lost history'; end if;
    update space_memberships set "revokedAt"=now() where id=membership;
    begin
      update space_memberships set "revokedAt"=null where id=membership;
      raise exception 'Membership resurrected';
    exception when check_violation then null; end;
    insert into space_memberships("spaceId","authUserId","githubProviderId") values (first_space,account,'1001');
    if exists (select from space_memberships m join space_grants g on g."membershipId"=m.id
        where m."spaceId"=first_space and m."revokedAt" is null)
      then raise exception 'Replacement membership inherited a grant'; end if;
  end loop;
end
$test$;
