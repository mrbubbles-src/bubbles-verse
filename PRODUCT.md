# Product

## Register

product

## Users

Manuel builds Bubbles-Verse for himself, friends and acquaintances. Visitors to [mrbubbles-src.dev](https://mrbubbles-src.dev) can get to know Manuel as MrBubbles, explore his projects and contact him. Teachers use classroom tools. People logging movement need a quick and encouraging way to record it. Readers of the Vault look for a specific solution.

## Product Purpose

Bubbles-Verse is a personal, non-commercial collection of independent apps. Commercial work belongs outside this collection. The apps share design patterns, engineering tools and a family of illustrated helpers. Each app has its own purpose, permissions and data boundaries.

| App                                                 | Main task                                                      | Boundary                                                                                                                  |
| --------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| [Website](apps/website/README.md)                   | Introduce Manuel and show his work in German and English.      | The public site reads published content. Empty project, mascot and career sections disappear with their navigation links. |
| [Dashboard](apps/dashboard/README.md)               | Draft, review and publish website content and Vault articles.  | Website editing and optional AI assistance are owner-only. A draft can change without altering the published version.     |
| [TeacherBuddy](apps/teacherbuddy/README.md)         | Help teachers manage classroom activities, groups and quizzes. | Classroom data stays in the browser. Shared links show the tool.                                                          |
| [It Counts](apps/it-counts/README.md)               | Record everyday movement and see progress.                     | Activity history and levels stay local. Keep the basic workflow available offline.                                        |
| [The Coding Vault](apps/the-coding-vault/README.md) | Find and read technical notes.                                 | Only published material from the selected environment belongs in the public reader.                                       |

The old portfolio is an inactive reference. A planned app, an invitation flow or a possible integration belongs in its own brief until implemented. Access to one app does not grant access to another.

## Brand Personality

Friendly, practical and occasionally playful. Write about real situations in plain language. The website can sound like Manuel talking to a visitor. Use natural German with umlauts and idiomatic English. Keep editing and error messages direct. Dotty can say “Doch. Das zählt.” when a short walk feels too small to log.

## Anti-references

Avoid generic sales copy, inflated promises, repeated prompts to enable AI and interfaces built entirely from identical cards. Avoid using the public website’s sky and animations as decoration in every workspace.

## Design Principles

- Make the core task work without AI. For writing assistance, show the proposal and let the person choose what to keep.
- Keep unpublished work, personal data and development examples out of public pages and link previews. Follow the [app data contract](docs/contracts/application-data.md).
- Reuse the shared UI, footer, theme and link previews. Keep each app’s layout appropriate for its task. See [DESIGN.md](DESIGN.md) and the [mascot skill](.agents/skills/bubbles-verse-mascots/SKILL.md).
- Review the [app’s privacy information](docs/contracts/app-notices.md) before first publication and whenever data handling changes.

## Accessibility & Inclusion

Aim for WCAG AA. Make primary actions usable with keyboard, touch and assistive technology. Respect reduced motion, keep both themes legible, and allow space for longer translations.
