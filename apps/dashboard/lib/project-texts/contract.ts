import type {
  ChatGPTProfile,
  ModelOption,
  ReasoningEffort,
} from '@bubbles/ai-ui/options';
import type { UsageReceipt, UsageSource } from '@bubbles/ai/usage';
import type { ProjectCopy } from '@bubbles/website-content/project-copy';

import type { TranslatedCopy, TranslationInput } from './translation';

export type ProjectTextSource = UsageSource;
export type { ChatGPTProfile, ModelOption as ProjectModel };
export type ProjectLanguage = 'de' | 'en';
export type ProjectTranslation = Record<ProjectLanguage, ProjectCopy>;
export const projectInputLimits = { title: 100, notes: 1200 } as const;

export type ProjectTextRequest =
  | {
      action: 'translate';
      content: TranslationInput;
      source: ProjectTextSource;
      profileId?: string;
      model: string;
      effort?: ReasoningEffort;
    }
  | { action: 'status'; source: ProjectTextSource }
  | { action: 'connect' | 'disconnect'; source: 'chatgpt'; profileId?: string }
  | {
      action: 'suggest';
      source: ProjectTextSource;
      profileId?: string;
      model: string;
      title: string;
      notes: string;
      effort?: ReasoningEffort;
    };

export type ProjectTextReply =
  | { kind: 'translation'; fields: TranslatedCopy; usage: UsageReceipt }
  | { kind: 'authorization'; url: string }
  | {
      kind: 'ready';
      models: ModelOption[];
      catalogUnavailable?: boolean;
      welcome?: boolean;
      profile?: ChatGPTProfile;
    }
  | {
      kind: 'disconnected';
      profiles: ChatGPTProfile[];
      pending?: boolean;
      revocationPending?: boolean;
    }
  | { kind: 'suggestions'; variants: ProjectTranslation[]; usage: UsageReceipt }
  | {
      kind: 'error';
      usage?: UsageReceipt;
      error:
        | 'access'
        | 'limit'
        | 'connection'
        | 'input'
        | 'model'
        | 'result'
        | 'request';
    };
