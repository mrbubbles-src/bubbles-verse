export type Version = {
  id: string;
  revision: number;
  publishedRevision: number | null;
};

export type PublicationCommand =
  | { action: 'create'; draft: object }
  | { action: 'save'; id: string; revision: number; draft: object }
  | { action: 'publish' | 'withdraw'; id: string; revision: number }
  | { action: 'refresh' };

type Input = {
  record?: Version;
  home: boolean;
  busy: boolean;
  changed: boolean;
  validated?: object;
  issue?: string;
  pending: boolean;
};

/** A command exists only while its preconditions still hold in the editor. */
export function publicationState({
  record,
  home,
  busy,
  changed,
  validated,
  issue,
  pending,
}: Input) {
  const visible = record?.publishedRevision != null;
  const current = visible && record.publishedRevision === record.revision;
  const status = changed
    ? 'Ungespeicherte Änderungen'
    : current
      ? 'Veröffentlicht'
      : !record
        ? home
          ? 'Die Website verwendet die Standardtexte.'
          : 'Neuer Entwurf'
        : visible
          ? 'Entwurf gespeichert. Die bisherige Fassung ist weiter sichtbar.'
          : 'Entwurf gespeichert';
  const saved = !busy && !changed && record;
  const save: PublicationCommand | undefined =
    !busy && changed && validated
      ? record
        ? {
            action: 'save',
            id: record.id,
            revision: record.revision,
            draft: validated,
          }
        : { action: 'create', draft: validated }
      : undefined;
  const publish =
    saved && !current && !issue && validated
      ? ({ action: 'publish', id: saved.id, revision: saved.revision } as const)
      : undefined;
  const withdraw =
    saved && visible
      ? ({
          action: 'withdraw',
          id: saved.id,
          revision: saved.revision,
        } as const)
      : undefined;
  const refresh =
    !busy && pending ? ({ action: 'refresh' } as const) : undefined;
  return {
    status,
    visible,
    current,
    save,
    publish,
    withdraw,
    refresh,
  } as const;
}

export type Confirmation =
  'leave' | Extract<PublicationCommand, { action: 'publish' | 'withdraw' }>;

/** Never transfer consent to a different draft or a newer revision. */
export function confirmedCommand(
  state: ReturnType<typeof publicationState>,
  confirmation: Exclude<Confirmation, 'leave'>
) {
  const command = state[confirmation.action];
  return command?.id === confirmation.id &&
    command.revision === confirmation.revision
    ? command
    : undefined;
}
