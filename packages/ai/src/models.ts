/** Only public display metadata can cross this boundary. */
export const effortLevels = [
  'none',
  'minimal',
  'low',
  'medium',
  'high',
  'xhigh',
  'max',
] as const;
export type ReasoningEffort = (typeof effortLevels)[number];

export type ModelOption = {
  id: string;
  label: string;
  efforts?: readonly ReasoningEffort[];
};

export type ModelSelection = { model: string; effort?: ReasoningEffort };

const standard = ['low', 'medium', 'high', 'xhigh', 'max'] as const;
const flexible = ['none', ...standard] as const;

// Responses API capabilities for exact model IDs when discovery omits levels.
// https://developers.openai.com/api/docs/guides/reasoning#reasoning-effort
const known = new Map<string, readonly ReasoningEffort[]>([
  ['gpt-6.3-astra', standard],
  ['gpt-6.2-astra', standard],
  ['gpt-6.2-sol', standard],
  ['gpt-6.1-sol', standard],
  ['gpt-6.1-terra', flexible],
  ['gpt-6-luna', flexible],
]);

/** An explicit catalog takes precedence, including an empty list. */
export function modelOption(
  id: string,
  label: string,
  supported?: unknown
): ModelOption {
  const values = Array.isArray(supported)
    ? supported.map((item) => item?.effort ?? item)
    : [];
  const efforts =
    supported === undefined
      ? known.get(id)
      : effortLevels.filter((level) => values.includes(level));
  return efforts?.length ? { id, label, efforts } : { id, label };
}

export function acceptsSelection(
  models: readonly ModelOption[],
  id: string,
  effort?: ReasoningEffort
) {
  return models.some(
    (model) =>
      model.id === id &&
      (effort === undefined || model.efforts?.includes(effort))
  );
}
