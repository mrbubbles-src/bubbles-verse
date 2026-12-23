# Monorepo documentation

This folder is the entrypoint for **bubbles-verse as a monorepo**: architecture, setup, tooling, troubleshooting, and cross-cutting contracts. App- and package-specific documentation stays beside its owning workspace under `apps/*/docs/` or `packages/*/docs/`.

## Start here

1. [Onboarding](development/onboarding.md) - install, tool versions, and first successful run
2. [Architecture](architecture/monorepo.md) - workspace graph and dependency boundaries
3. [Tooling](development/tooling.md) - Bun, Turbo, ESLint, Prettier, TypeScript, and tests
4. [React Doctor](development/react-doctor.md) - full scans, changed code, and CI
5. [Troubleshooting](development/troubleshooting.md) - cache, environment, hostname, and workspace issues

The [generated repository knowledge index](archive/repository-scan-2026-04/index.md) is a dated snapshot, not the canonical home for new app or package documentation.

## Cross-cutting references

- [Product context](../PRODUCT.md) and [design guidance](../DESIGN.md) describe who uses the apps and how the interfaces fit together. The [Impeccable metadata](../.impeccable/design.json) accompanies these documents. App styles live in the source files.
- [Mascot and logo skill](../.agents/skills/bubbles-verse-mascots/SKILL.md) with reference artwork and examples for new threads
- [Release checklist for the five apps](operations/app-release.md)
- [Legal and privacy notices before releasing an app](contracts/app-notices.md)
- [Supabase schemas by app and environment](contracts/application-data.md)
- [Markdown package reference review](contracts/markdown-packages-reference-review-2026-04-13.md)
- [Markdown package remediation plan](contracts/markdown-packages-remediation-plan-2026-04-13.md)
- [Archive](archive/README.md) — generated snapshots and historical handoffs
- [Approved plans and specifications](superpowers/)

## Workspace documentation

| Workspace         | Entry point                                       | Deeper docs                                                |
| ----------------- | ------------------------------------------------- | ---------------------------------------------------------- |
| Dashboard         | [README](../apps/dashboard/README.md)             | [Docs index](../apps/dashboard/docs/README.md)             |
| It Counts         | [README](../apps/it-counts/README.md)             | [Docs index](../apps/it-counts/docs/README.md)             |
| Website           | [README](../apps/website/README.md)               | [Changelog](../apps/website/CHANGELOG.md)                  |
| TeacherBuddy      | [README](../apps/teacherbuddy/README.md)          | [Docs index](../apps/teacherbuddy/docs/README.md)          |
| The Coding Vault  | [README](../apps/the-coding-vault/README.md)      | [Docs index](../apps/the-coding-vault/docs/README.md)      |
| Cloudinary        | [README](../packages/cloudinary/README.md)        | [Changelog](../packages/cloudinary/CHANGELOG.md)           |
| AI controls       | [README](../packages/ai-ui/README.md)             | [Changelog](../packages/ai-ui/CHANGELOG.md)                |
| Footer            | [README](../packages/footer/README.md)            | [Changelog](../packages/footer/CHANGELOG.md)               |
| Link previews     | [README](../packages/social-cards/README.md)      | [Changelog](../packages/social-cards/CHANGELOG.md)         |
| ESLint config     | [README](../packages/eslint-config/README.md)     | [Docs index](../packages/eslint-config/docs/README.md)     |
| Markdown editor   | [README](../packages/markdown-editor/README.md)   | [Docs index](../packages/markdown-editor/docs/README.md)   |
| TypeScript config | [README](../packages/typescript-config/README.md) | [Docs index](../packages/typescript-config/docs/README.md) |
| UI                | [README](../packages/ui/README.md)                | [Docs index](../packages/ui/docs/README.md)                |
| Website content   | [README](../packages/website-content/README.md)   | [Changelog](../packages/website-content/CHANGELOG.md)      |

Packages without deeper documentation use their local `README.md` as the entrypoint. Root [`CHANGELOG.md`](../CHANGELOG.md) remains reserved for cross-cutting changes.

## Scope boundary

Generated snapshots and historical workflow artifacts live under `archive/`. Do not add new workspace-owned contracts here; put them in the owning app or package.
