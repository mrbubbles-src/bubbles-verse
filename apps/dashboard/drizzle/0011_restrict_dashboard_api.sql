-- The hosted table predates 0001. Match its timestamp on empty installations.
-- Never reinterpret an existing invitation's creation time.
do $preflight$
begin
  if (select count(*) from pg_class where relrowsecurity and oid in (
    'private.dashboard_github_allowlist'::regclass, 'public.profiles'::regclass,
    'public.profile_social_links'::regclass, 'public.app_modules'::regclass
  )) <> 4 or to_regclass('private.published_author_cards') is null
    or to_regclass('coding_vault_prod.content_items') is null
    or to_regclass('blog_prod.content_items') is null
    or to_regprocedure('private.dashboard_bound_login(uuid,uuid)') is null
  then raise exception 'Expected the reviewed Dashboard baseline through 0010'; end if;

  if exists (select from pg_attribute where attrelid='private.dashboard_github_allowlist'::regclass
    and attname='created_at' and atttypid='timestamp'::regtype) then
    lock table private.dashboard_github_allowlist in access exclusive mode;
    if exists (select from private.dashboard_github_allowlist)
    then raise exception 'Confirm the historic time zone before converting existing invitations'; end if;
    alter table private.dashboard_github_allowlist alter column created_at
      type timestamptz using created_at at time zone 'UTC';
  end if;
end
$preflight$;
--> statement-breakpoint

-- All modifications use the authenticated server actions. RLS does not guard
-- table-level privileges such as TRUNCATE. Keep existing SELECT grants only.
revoke insert, update, delete, truncate, references, trigger, maintain
  on public.app_modules, public.profiles, public.profile_social_links,
    private.dashboard_github_allowlist from public, anon, authenticated;
--> statement-breakpoint
revoke select on public.profiles, private.dashboard_github_allowlist from public, anon;
--> statement-breakpoint
-- Auth hooks use the restricted functions from 0006.
revoke select on private.dashboard_github_allowlist from supabase_auth_admin;
--> statement-breakpoint
drop policy "owners manage dashboard allowlist" on private.dashboard_github_allowlist;
--> statement-breakpoint
drop policy "owner manage app modules" on public.app_modules;
--> statement-breakpoint
alter policy "public read active app modules" on public.app_modules to anon;
--> statement-breakpoint
alter policy "dashboard read app modules" on public.app_modules
  using ("isActive" or (select private.is_dashboard_user()));
--> statement-breakpoint

-- The author projection retains its independent column grants and visibility
-- policy. Only the verified owner or the profile holder may read a full row.
drop policy "owners delete profiles" on public.profiles;
--> statement-breakpoint
drop policy "users insert own profile" on public.profiles;
--> statement-breakpoint
drop policy "users manage own profile" on public.profiles;
--> statement-breakpoint
alter policy "dashboard read profiles" on public.profiles using (
  (select private.is_dashboard_owner()) or (
    (select private.is_dashboard_user()) and "authUserId" = (select auth.uid())::text
  )
);
--> statement-breakpoint
drop policy "users manage own profile social links" on public.profile_social_links;
--> statement-breakpoint
alter policy "public read published author social links" on public.profile_social_links to anon;
--> statement-breakpoint
alter policy "dashboard read profile social links" on public.profile_social_links using (
  (select private.is_dashboard_owner()) or (
    (select private.is_dashboard_user()) and "profileId" = (select private.current_profile_id())
  ) or exists (
    select 1 from public.published_author_profiles p where p.id=profile_social_links."profileId"
  )
);
--> statement-breakpoint
-- Obsolete helpers for the former shared content tables have no client callers.
revoke execute on function private.can_manage_profile(text),
  private.can_insert_content_item(text,text,text), private.can_manage_dashboard_content()
  from public, anon, authenticated;
