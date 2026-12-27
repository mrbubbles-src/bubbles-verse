import type { MarkdownAlertsProps } from '@bubbles/markdown-renderer';

import { MarkdownAlerts } from '@bubbles/markdown-renderer';

import { getCopy } from '@/i18n/server';

/** Keep the original headings of older Vault articles in the shared alert layout. */
export default async function VaultAlerts({
  type = 'info',
  children,
}: Pick<MarkdownAlertsProps, 'type' | 'children'>) {
  const { t } = await getCopy();
  const labels = {
    info: t('Wusstest Du schon?'),
    success: t('Ah, der Klassiker!'),
    warning: t('Vorsicht ist besser als Nachsicht!'),
    danger: t('Willkommen in der Gefahrenzone!'),
  };
  return (
    <MarkdownAlerts type={type} title={labels[type]}>
      {children}
    </MarkdownAlerts>
  );
}
