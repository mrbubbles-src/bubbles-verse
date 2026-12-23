-- Exercise only the empty development singleton, discarding changes even on success.
do $test$
begin
  if exists (select from website_dev.texts) then
    raise notice 'Homepage already in use, skip empty-state rehearsal';
    return;
  end if;
  set local role bv_site_dev_writer;
  insert into website_dev.texts(draft) values ('{"kind":"intro","copy":{"de":{},"en":{}}}');
  begin
    insert into website_dev.texts(draft) values ('{"kind":"intro"}');
    raise exception 'Duplicate home allowed';
  exception when unique_violation then null; end;
  set local role bv_site_dev_reader;
  if exists (select id from website_dev.texts) then raise exception 'Draft visible'; end if;
  set local role bv_site_dev_writer;
  update website_dev.texts set published=draft, published_at=now(), published_revision=1,
    revision=2, draft=draft||'{"private":true}'::jsonb where id='home';
  set local role bv_site_dev_reader;
  if not exists (select id from website_dev.texts where id='home' and not (published ? 'private'))
    then raise exception 'Snapshot unavailable'; end if;
  set local role bv_site_dev_writer;
  update website_dev.texts set published=null,published_at=null,published_revision=null where id='home';
  set local role bv_site_dev_reader;
  if exists (select id from website_dev.texts) then raise exception 'Withdrawal failed'; end if;
  reset role;
  raise exception using errcode='BV013',message='Discard test';
exception when sqlstate 'BV013' then null;
end
$test$;
