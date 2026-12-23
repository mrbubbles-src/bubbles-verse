import type { ComponentPropsWithoutRef, ReactNode } from 'react';

import { defaultComponents } from '@bubbles/markdown-renderer';

import { getCopy } from '@/i18n/server';
import VaultAlerts from './components/layout/vault/vault-components/vault-alerts';
import VaultCodeBlock from './components/layout/vault/vault-components/vault-code/vault-codeblock';
import VaultDetailsToggle from './components/layout/vault/vault-components/vault-details-toggle';
import VaultEmbed from './components/layout/vault/vault-components/vault-embed';
import VaultLink from './components/layout/vault/vault-components/vault-link';

type AnchorProps = ComponentPropsWithoutRef<'a'>;

/**
 * Extend the shared markdown-renderer registry with Vault-only MDX tags while
 * keeping the package defaults for all base markdown elements.
 */
const components = {
  ...defaultComponents,
  table: async (props: ComponentPropsWithoutRef<'table'>) => {
    const { t } = await getCopy();
    return (
      <div
        role="region"
        aria-label={t('Tabelle')}
        tabIndex={0}
        className="w-full max-w-full overflow-x-auto focus-visible:outline-2 focus-visible:outline-ring">
        <defaultComponents.table {...props} />
      </div>
    );
  },
  a: ({ href, children, ...props }: AnchorProps) =>
    href ? (
      <VaultLink href={href} {...props}>
        {children}
      </VaultLink>
    ) : (
      <>{children}</>
    ),
  VaultAlerts: ({
    type = 'info',
    children,
  }: {
    type?: 'info' | 'success' | 'warning' | 'danger';
    children: ReactNode;
  }) => <VaultAlerts type={type}>{children}</VaultAlerts>,
  VaultChecklist: defaultComponents.MarkdownChecklist,
  VaultCodeBlock,
  VaultDetailsToggle: ({
    text,
    children,
  }: {
    text: string;
    children: ReactNode;
  }) => <VaultDetailsToggle text={text}>{children}</VaultDetailsToggle>,
  VaultEmbed,
  VaultImage: defaultComponents.MarkdownImage,
  VaultLink,
};

declare global {
  type MDXProvidedComponents = typeof components;
}

/**
 * Return the Vault's MDX component registry for package-driven MDX rendering.
 */
export function useMDXComponents(): MDXProvidedComponents {
  return components;
}

export { components };
