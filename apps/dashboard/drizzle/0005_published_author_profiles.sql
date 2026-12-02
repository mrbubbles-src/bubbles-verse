drop policy if exists "public read published author profiles" on public.profiles;
--> statement-breakpoint

-- The view owner reads the private rows. Only these fields and published authors
-- may cross that boundary, even when the caller can add a filter to the view.
create view public.published_author_profiles with (security_barrier = true) as
select p.id, p."displayName", p.slug, p."avatarUrl", p.bio
from public.profiles p
where exists (
  select 1
  from public.content_items ci
  where ci."authorProfileId" = p.id and ci.status = 'published'
);
--> statement-breakpoint

-- Supabase projects can grant default write privileges on new views.
revoke all on public.published_author_profiles from public, anon, authenticated;
--> statement-breakpoint

do $$
declare
  reader text;
begin
  foreach reader in array array['anon', 'authenticated'] loop
    if has_table_privilege(reader, 'public.profiles', 'select')
       and has_table_privilege(reader, 'public.content_items', 'select') then
      execute format('grant select on public.published_author_profiles to %I', reader);
    end if;
  end loop;
end
$$;
