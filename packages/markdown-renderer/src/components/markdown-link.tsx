'use client';

import type { Route } from 'next';
import type { ComponentPropsWithoutRef, ReactElement, ReactNode } from 'react';

import {
  Children,
  cloneElement,
  createContext,
  isValidElement,
  useContext,
} from 'react';

import Link from 'next/link';

import { useLanguage } from '@bubbles/ui/components/language-provider';
import {
  ArrowUpRight01Icon,
  HugeiconsIcon,
  SquareArrowUpRightIcon,
} from '@bubbles/ui/lib/hugeicons';
import { localPath } from '@bubbles/ui/lib/languages';
import { cn } from '@bubbles/ui/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@bubbles/ui/shadcn/tooltip';

import { isSafeMarkdownUrl } from '../lib/markdown-url';

export type MarkdownLinkProps = ComponentPropsWithoutRef<'a'>;

type ElementWithChildrenProps = {
  children?: ReactNode;
};

export type ArticlePreview = { origin: string | null; path?: string };
export const ArticlePreviewContext = createContext<ArticlePreview | null>(null);

/**
 * Guard anchor elements so nested anchors can be removed before render.
 *
 * @param node - Candidate node from the rendered children tree.
 * @returns Whether the node is a literal anchor element.
 */
function isAnchorElement(
  node: ReactNode
): node is ReactElement<ElementWithChildrenProps, 'a'> {
  return isValidElement(node) && node.type === 'a';
}

/**
 * Recursively unwrap nested anchor descendants to avoid invalid anchor-in-anchor
 * markup coming from rich MDX content.
 *
 * @param node - React node tree to sanitize.
 * @returns Sanitized node tree with nested anchors removed.
 */
function stripNestedAnchors(node: ReactNode): ReactNode {
  if (isAnchorElement(node)) {
    return Children.map(node.props.children, stripNestedAnchors);
  }

  if (!isValidElement<ElementWithChildrenProps>(node)) {
    return node;
  }

  if (node.props.children === undefined) {
    return node;
  }

  return cloneElement(
    node,
    node.props,
    Children.map(node.props.children, stripNestedAnchors)
  );
}

/**
 * Render internal, hash, and external links with the tooltip behavior used in
 * the reference implementation.
 *
 * @param props - Native anchor props with optional href and rich children.
 * @returns Styled link or plain children when no href is provided.
 */
export function MarkdownLink({ href, children, ...props }: MarkdownLinkProps) {
  const className =
    'text-primary hover:text-primary/80 inline-block cursor-pointer font-bold underline underline-offset-4 transition-all duration-300 ease-in-out active:scale-95';
  const language = useLanguage('de');
  const en = language === 'en';
  const sanitizedChildren = Children.map(children, stripNestedAnchors);

  const preview = useContext(ArticlePreviewContext);
  if (!href || !isSafeMarkdownUrl(href)) {
    return <>{sanitizedChildren}</>;
  }

  href = href.trim();
  const absolute = /^[a-z][a-z0-9+.-]*:/i.test(href);
  if (!absolute && !href.startsWith('#')) {
    if (/^\/(?:vault(?:[/?#]|$)|[?#]|$)/.test(href))
      href = localPath(language, href);
    if (preview) {
      const base = preview.origin && URL.parse(preview.origin);
      const path = href.startsWith('/') ? '/' : preview.path;
      if (!base || !['https:', 'http:'].includes(base.protocol) || !path) {
        return (
          <>
            {sanitizedChildren}{' '}
            <small className="text-muted-foreground">
              (
              {en
                ? 'Link unavailable until the Vault address and article path are set'
                : 'Link erst mit Vault-Adresse und Artikelpfad verfügbar'}
              : {href})
            </small>
          </>
        );
      }
      href = new URL(href, base.origin + path).href;
    } else if (!href.startsWith('/')) {
      // Public pages already have the correct document URL.
      return (
        <a href={href} className={cn(className, 'touch-hitbox')} {...props}>
          {sanitizedChildren}
        </a>
      );
    }
  }

  if (href.startsWith('/')) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <Link
              href={href as Route}
              className={cn(className, 'touch-hitbox')}
              {...props}>
              {sanitizedChildren}
              <HugeiconsIcon
                icon={SquareArrowUpRightIcon}
                strokeWidth={2}
                className="ml-0.5 inline-block size-4"
              />
            </Link>
          }
        />
        <TooltipContent className="z-1001 text-pretty">
          {href === '/'
            ? en
              ? 'Home'
              : 'Zur Startseite'
            : en
              ? `Go to ${href}`
              : `Navigiere zu ${href}`}
        </TooltipContent>
      </Tooltip>
    );
  }

  if (href.startsWith('#')) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <a href={href} className={cn(className, 'touch-hitbox')} {...props}>
              {sanitizedChildren}
            </a>
          }
        />
        <TooltipContent className="z-1001 text-pretty">
          {en ? `Jump to ${href}` : `Scroll zum Abschnitt ${href}`}
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(className, 'touch-hitbox')}
            {...props}>
            {sanitizedChildren}
            <HugeiconsIcon
              icon={ArrowUpRight01Icon}
              strokeWidth={2}
              className="ml-0.5 inline-block size-4"
            />
          </a>
        }
      />
      <TooltipContent className="z-1001 text-pretty">
        {en
          ? `Open “${href}” in a new tab`
          : `Öffne „${href}“ in einem neuen Tab`}
      </TooltipContent>
    </Tooltip>
  );
}
