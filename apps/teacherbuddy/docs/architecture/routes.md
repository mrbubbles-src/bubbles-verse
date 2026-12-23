# Routes

## App layout

Pages live under `app/[lang]`. The table lists suffixes. Open `/de` or `/en` for the home page and e.g. `/de/students` for students in German. The [proxy](../../proxy.ts) negotiates the browser language for old links. Filter parameters and anchors survive the language switch.

The localized layout supplies document language, providers, app shell, footer, privacy notice and notifications. The same directory contains the loading, error and not-found views.

## Pages

| Route             | File                                 | Description                                                            |
| ----------------- | ------------------------------------ | ---------------------------------------------------------------------- |
| `/`               | `app/[lang]/page.tsx`                | Dashboard with feature cards (server-rendered)                         |
| `/students`       | `app/[lang]/students/page.tsx`       | Class + roster management: full class import, student add/edit/exclude |
| `/generator`      | `app/[lang]/generator/page.tsx`      | Random student generator with class-scoped no-repeat logic             |
| `/quizzes`        | `app/[lang]/quizzes/page.tsx`        | Quiz builder: create, edit, import questions                           |
| `/play`           | `app/[lang]/play/page.tsx`           | Quiz play mode with class-scoped question/student pairing              |
| `/breakout-rooms` | `app/[lang]/breakout-rooms/page.tsx` | Class-scoped random group generator                                    |
| `/projects`       | `app/[lang]/projects/page.tsx`       | Class-scoped project list management                                   |

## Route metadata

See [metadata and link previews](../operations/metadata-and-seo.md) for localized page metadata, canonical URLs and the public image catalog. Classroom data stays on this browser's origin.

## Navigation

- **Sidebar**: `lib/sidebar.ts` defines the shared sidebar sections and breadcrumb mapping for TeacherBuddy. The rendered UI comes from `BubblesSidebarLayout`.
- **Header** — `components/app-shell.tsx` supplies the localized breadcrumbs and page guide, language switch, theme toggle and quiz timer. The sidebar, app header and footer use the same language as the page.

## Route Components

Each route page typically:

1. Uses `generateMetadata` for a tool or inherits the home metadata
2. Renders a main feature component, passing a `skeleton` prop where applicable (e.g. `StudentForm skeleton={<StudentFormSkeleton />}`, `QuizEditor skeleton={<QuizEditorSkeleton />}`)
3. Optionally renders secondary components (e.g. `StudentTable`, `ProjectListView`)
4. Feature components show the skeleton until `state.ui.isHydrated` is true

## State

The layout reads the sidebar cookie on the server. Client-side state is hydrated on mount via `AppStoreProvider` and persisted to `localStorage` (see [state-and-storage.md](state-and-storage.md)).
