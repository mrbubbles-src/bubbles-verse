# Dashboard access with GitHub

An owner invites a lowercase GitHub username and verified email through `/account`. The entry can be disabled or assigned a different role. A pending invitation has no access.

## Login and access

1. Supabase exchanges the GitHub OAuth code. The optional Before User Created hook filters new signups against active, unbound invitations. Its signup data cannot grant privileges.
2. The Dashboard exchanges the PKCE code at `/auth/callback`. It checks the provider identity against verified claims. Postgres confirms an active OAuth session, one GitHub identity, a matching confirmed email and the invited login.
3. The first matching login pins both the Supabase user UUID and GitHub's numeric provider ID. The callback refreshes the claims once after creating a binding. A different user or provider ID cannot take over an existing entry.
4. Protected pages and API handlers call `checkDashboardAccess()` through the server session helpers. A fresh provider record and signed claims identify the request. `private.dashboard_bound_login` checks the database on each request. The access token hook and RLS use the same database decision. Existing role claims alone confer no access.

Disabling an invitation preserves its binding. Deleting the invitation removes the binding. Deleting the Auth account alone leaves the original binding reserved. A GitHub rename or email change requires a deliberately reissued invitation. Establish another verified owner or use the trusted database administration path before changing the last owner's identity.

Dashboard logout signs out of Supabase. GitHub may still recognize the browser and authorize a subsequent sign-in without another password prompt.

## Setup and verification

Apply [migration 0006](../../drizzle/0006_pin_dashboard_github_identities.sql) before updating the app. It requires the Supabase Auth schema and roles. It pins existing verified, enabled accounts and leaves other invitations pending. The server uses the trusted Postgres connection. Client roles cannot read or write the binding table.

Configure GitHub as the sign-in provider. In Supabase Auth Hooks, select `public.dashboard_before_user_created` for **Before User Created** and `public.dashboard_custom_access_token_hook` for **Custom Access Token** if signup filtering and extra claims are desired. Creating the functions alone does not activate the hooks. The app and RLS independently enforce the binding.

On an initialized database with a signed-in owner, run [the read-only SQL checks](../../__tests__/drizzle/github-binding.sql) as the migration role. They raise an exception on a mismatch without printing account data. Also test a real GitHub sign-in, a revoked invitation and a previously issued token on a disposable account.

Before a live change, back up function definitions and grants. Rehearse the migration and restoration in a rolled-back transaction. To reverse it, coordinate restoring the matching application and previous functions, preserve the binding table under its restricted permissions and verify owner access. Account for any newer migrations first.
