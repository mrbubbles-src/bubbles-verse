-- Exercise a new Dev draft and its public snapshot, then discard both.
do $test$
declare
  name text;
  item text;
  visible integer;
  draft jsonb;
begin
  foreach name in array array['career','mascots'] loop
    draft:=jsonb_build_object('kind',case when name='career' then 'milestone' else 'mascot' end);
    set local role bv_site_dev_writer;
    execute format('insert into website_dev.%I(draft) values($1) returning id',name) into item using draft;
    set local role bv_site_dev_reader;
    execute format('select count(*) from website_dev.%I where id=$1',name) into visible using item;
    if visible<>0 then raise exception 'Draft visible'; end if;
    set local role bv_site_dev_writer;
    execute format('update website_dev.%I set published=draft,published_revision=1,published_at=now(),
       draft=draft||jsonb_build_object(''private'',true),revision=2 where id=$1',name) using item;
    set local role bv_site_dev_reader;
    execute format('select count(*) from website_dev.%I where id=$1 and published=$2',name)
       into visible using item,draft;
    if visible<>1 then raise exception 'Published snapshot changed'; end if;
    set local role bv_site_dev_writer;
    execute format('update website_dev.%I set published=null,published_revision=null,published_at=null where id=$1',name) using item;
    set local role bv_site_dev_reader;
    execute format('select count(*) from website_dev.%I where id=$1',name) into visible using item;
    if visible<>0 then raise exception 'Withdrawn row visible'; end if;
    reset role;
  end loop;
  raise exception using errcode='BV012',message='Discard website test rows';
exception when sqlstate 'BV012' then null;
end
$test$;
