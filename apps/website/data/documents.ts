import Negotiator from 'negotiator';

import { siteUrl } from '@/data/profile';

const markdown = 'text/markdown; charset=utf-8';
const html = 'text/html; charset=utf-8';
const transport = [
  'RSC',
  'Next-Router-Prefetch',
  'Next-Router-Segment-Prefetch',
  'Next-Action',
];
export const varyDocument = ['Accept', ...transport].join(', ');
// Keep prerendering inside Next. A shared cache may ignore format or language
// negotiation, and the App Router can replace the Vary fields on HTML.
export const documentHeaders = {
  Vary: varyDocument,
  'Cache-Control': 'private, no-cache, must-revalidate',
  'CDN-Cache-Control': 'no-store',
};
export const indexLink = `<${siteUrl('/llms.txt')}>; rel="describedby"`;

/** Leave framework transport and mutations alone. HTML wins when a client has no preference. */
export function requestedDocument(request: Request) {
  const { headers, method } = request;
  const accept = headers.get('accept') ?? '*/*';
  if (
    (method !== 'GET' && method !== 'HEAD') ||
    transport.some((header) => headers.has(header)) ||
    accept.includes('text/x-component') ||
    new URL(request.url).searchParams.has('_rsc')
  )
    return 'transport';
  const type = new Negotiator({ headers: { accept } }).mediaType([
    html,
    markdown,
  ]);
  if (type === markdown) return 'markdown';
  return type === html ? 'html' : 'unsupported';
}

/** Return a recoverable document error without echoing any request data. */
export function missingMarkdown() {
  return new Response(
    `# 404 · Seite nicht gefunden / Page not found\n\n[Deutsch](${siteUrl('/de.md')}) · [English](${siteUrl('/en.md')}) · [Index](${siteUrl('/llms.txt')})\n`,
    {
      status: 404,
      headers: {
        'Content-Type': markdown,
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex',
        Vary: varyDocument,
        Link: indexLink,
      },
    }
  );
}
