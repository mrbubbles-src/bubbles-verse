import type { ProjectCopy } from '@bubbles/website-content/project-copy';

export type ProjectTextSource = 'chatgpt' | 'api';
export type ProjectModel = { id: string; label: string };
/** A local opaque reference, never an OAuth client ID or a token. */
export type ChatGPTProfile = { id: string; label: string };
export type ProjectLanguage = 'de' | 'en';
export const projectInputLimits = { title: 100, notes: 1200 } as const;

export type ProjectTextRequest =
  | { action: 'status'; source: ProjectTextSource }
  | { action: 'connect' | 'disconnect'; source: 'chatgpt'; profileId?: string }
  | {
      action: 'suggest';
      source: ProjectTextSource;
      profileId?: string;
      model: string;
      title: string;
      notes: string;
      language: ProjectLanguage;
    };

export type ProjectTextReply =
  | { kind: 'authorization'; url: string }
  | {
      kind: 'ready';
      models: ProjectModel[];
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
  | { kind: 'suggestions'; variants: ProjectCopy[] }
  | {
      kind: 'error';
      error:
        | 'access'
        | 'limit'
        | 'connection'
        | 'input'
        | 'model'
        | 'result'
        | 'request';
    };
