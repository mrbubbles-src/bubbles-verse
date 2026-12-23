# @bubbles/ai-ui

The controls use the nearest `@bubbles/ui` language provider and default to German. Model identifiers, reasoning values and profile names are unchanged across languages.

Controlled React components for optional AI features. The package uses the existing `@bubbles/ui` primitives and Tailwind sources.

| Export                        | Purpose                                                                                                                                                               |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@bubbles/ai-ui/model-picker` | `ModelPicker` accepts ordered models, a selection, pending state and model and effort callbacks. Omit levels to hide the reasoning control.                           |
| `@bubbles/ai-ui/chatgpt`      | `LocalChatGPTSignIn` opens a blank tab during the click and passes it to the app with an opaque profile ID. `ChatGPTWelcome` and `ChatGPTUsageLink` explain plan use. |
| `@bubbles/ai-ui/options`      | Shared serializable model, selection, effort and profile types. The effort list is safe for server-side validation.                                                   |

The option types and effort levels are re-exported from [@bubbles/ai](../ai/README.md). The consuming app supplies localized profile labels and a trusted authorization URL, handles blocked popups, closes unsuccessful tabs and owns all network calls. Keep credentials, authorization, account storage, model validation, billing and instructions on the server. Mount the local connection UI only in an eligible environment.

See the [Dashboard suggestions panel](../../apps/dashboard/components/project-texts/suggestions.tsx) and [its interaction tests](../../apps/dashboard/__tests__/components/project-texts.test.tsx). Run `bun run typecheck` and `bun run lint` here.
