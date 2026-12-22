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

/** An opaque profile reference for the local account picker. */
export type ChatGPTProfile = { id: string; label: string };
