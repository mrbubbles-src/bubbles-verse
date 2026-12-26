import { Fira_Code } from 'next/font/google';

export { montserrat, poppins } from './fonts/text';

/**
 * Shared monospace font for code and technical UI.
 * Apply `firaCode.variable` on the root element to expose `--font-code`.
 */
export const firaCode = Fira_Code({
  subsets: ['latin'],
  variable: '--font-code',
  display: 'swap',
  fallback: [
    'ui-monospace',
    'Cascadia Code',
    'Source Code Pro',
    'Menlo',
    'Consolas',
    'monospace',
  ],
});
