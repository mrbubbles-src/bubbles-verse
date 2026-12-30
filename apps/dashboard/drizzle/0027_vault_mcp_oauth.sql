ALTER TABLE "coding_vault_dev"."knowledge_credentials" DROP CONSTRAINT "knowledge_credential_audience";--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_credentials" DROP CONSTRAINT "knowledge_credential_audience";--> statement-breakpoint
ALTER TABLE "coding_vault_dev"."knowledge_credentials" ADD CONSTRAINT "knowledge_credential_audience" CHECK ("coding_vault_dev"."knowledge_credentials"."audience" in ('api','mcp','mcp_oauth'));--> statement-breakpoint
ALTER TABLE "coding_vault_prod"."knowledge_credentials" ADD CONSTRAINT "knowledge_credential_audience" CHECK ("coding_vault_prod"."knowledge_credentials"."audience" in ('api','mcp','mcp_oauth'));--> statement-breakpoint
-- Preserve existing function owners and ACLs. OAuth consent only narrows the
-- live grants. Check token expiry again when resuming after a database lock.
do $oauth$
declare
  area text;
  prefix text;
  human text;
  agent text;
begin
  foreach area in array array['coding_vault_dev','coding_vault_prod'] loop
    prefix := 'bv_' || replace(area,'coding_','') || '_knowledge_';
    human := prefix || 'contributor';
    agent := prefix || 'agent';

    execute format($f$
      create or replace function %1$I.knowledge_connection()
      returns table(key_id uuid,user_id uuid,provider_id text)
      language sql stable security definer set search_path = '' as $body$
        select c.id,c."authUserId",c."githubProviderId"
        from %1$I.knowledge_credentials c
        join private.dashboard_github_bindings b on b.auth_user_id=c."authUserId"
          and b.github_provider_id=c."githubProviderId"
        join lateral private.dashboard_verified_github(c."authUserId",null) v
          on (v.github_provider_id,v.github_username,v.email)=(b.github_provider_id,b.github_username,b.email)
        where current_setting('role')=%2$L
          and nullif(current_setting('bubbles.knowledge_user',true),'') is null
          and nullif(current_setting('bubbles.knowledge_session',true),'') is null
          and c.id=nullif(current_setting('bubbles.knowledge_credential',true),'')::uuid
          and c.digest=current_setting('bubbles.knowledge_proof',true)
          and c.audience=current_setting('bubbles.knowledge_audience',true)
          and (c.audience <> 'mcp_oauth' or (
            nullif(current_setting('bubbles.knowledge_oauth_exp',true),'')::bigint > extract(epoch from clock_timestamp())
            and string_to_array(current_setting('bubbles.knowledge_oauth_scopes',true),' ') &&
              array['vault:read','vault:suggest','vault:public:read','vault:public:suggest']))
          and c."revokedAt" is null and c."expiresAt">clock_timestamp()
      $body$
    $f$,area,agent);

    execute format($f$
      create or replace function %1$I.knowledge_scopes()
      returns table(target_id uuid,member_id uuid,key_id uuid,rights text[])
      language sql stable security definer rows 8 set search_path = '' as $body$
        with principal as (
          select a.user_id,a.provider_id,null::uuid as key_id
            from private.knowledge_actor() a where current_setting('role')=%2$L
          union all
          select c.user_id,c.provider_id,c.key_id from %1$I.knowledge_connection() c
            where current_setting('bubbles.knowledge_authenticated',true)=c.key_id::text
        )
        select s.id,m.id,p.key_id,array_agg(g.action order by g.action)
          from principal p
          join %1$I.space_memberships m on m."authUserId"=p.user_id and m."githubProviderId"=p.provider_id
          join %1$I.knowledge_spaces s on s.id=m."spaceId"
          join %1$I.space_grants g on g."membershipId"=m.id
          where s."archivedAt" is null and m."revokedAt" is null and
            (p.key_id is null or exists(select from %1$I.credential_grants cg
              where cg."credentialId"=p.key_id and cg."membershipId"=m.id and cg.action=g.action))
          and (p.key_id is null or current_setting('bubbles.knowledge_audience',true) <> 'mcp_oauth'
            or string_to_array(current_setting('bubbles.knowledge_oauth_scopes',true),' ') @>
              case when g.action='release_internal' then array['vault:suggest','vault:release_internal']
                else array['vault:'||g.action] end)
          group by s.id,m.id,p.key_id
      $body$
    $f$,area,human);

    execute format($f$
      create or replace function %1$I.knowledge_public_principal(needed text[])
      returns table(key_id uuid,user_id uuid,rights text[])
      language sql stable security definer set search_path = '' as $body$
        select c.key_id,c.user_id,array_agg(g.action order by g.action)
          from %1$I.knowledge_connection() c
          join %1$I.publication_grants g on g."credentialId"=c.key_id
          join lateral private.dashboard_verified_github(c.user_id,null) v on v.github_provider_id=c.provider_id
          where current_setting('bubbles.knowledge_authenticated',true)=c.key_id::text
            and (current_setting('bubbles.knowledge_audience',true) <> 'mcp_oauth' or
              ('vault:public:'||g.action) = any(string_to_array(current_setting('bubbles.knowledge_oauth_scopes',true),' ')))
            and (g.action='read' or (v.user_role='owner' and exists(
              select from %1$I.knowledge_owner o where o."authUserId"=c.user_id and o."githubProviderId"=c.provider_id)))
          group by c.key_id,c.user_id having array_agg(g.action) @> needed
      $body$
    $f$,area);
  end loop;
end
$oauth$;
