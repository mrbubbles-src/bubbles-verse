import type { Metadata } from 'next';

import { getVaultMetadataBase } from '@/lib/metadata';
import { home, vaultMetadata } from '@/lib/social';

import { Fira_Code, Fira_Mono, Montserrat, Poppins } from 'next/font/google';
import { cookies } from 'next/headers';

import { ThemeProvider } from '@bubbles/theme';
import { LanguageProvider } from '@bubbles/ui/components/language-provider';
import { Toaster } from '@bubbles/ui/shadcn/sonner';

import { VaultFrame } from '@/components/layout/general/vault-frame';
import { getPublishedLibrary } from '@/components/layout/vault/published-library';
import VaultSidebar from '@/components/layout/vault/sidebar/vault-sidebar';
import { getCopy } from '@/i18n/server';

import '@bubbles/markdown-renderer/styles/renderer';
import '@bubbles/ui/globals.css';
import '@/app/globals.css';

const firaCode = Fira_Code({
  variable: '--font-fira-code',
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
});
const firaCodeMono = Fira_Mono({
  variable: '--font-fira-code-mono',
  subsets: ['latin'],
  weight: ['400', '500', '700'],
});
const montserrat = Montserrat({
  variable: '--font-montserrat',
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
});
const poppins = Poppins({
  variable: '--font-poppins',
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
});

export async function generateMetadata(): Promise<Metadata> {
  const { language } = await getCopy();
  return {
    metadataBase: getVaultMetadataBase(),
    ...vaultMetadata(home, undefined, language),
    other: {
      'apple-mobile-web-app-title': 'thecodingvault.mrbubbles-src.dev',
      'is-agentic-site-type': 'content',
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [{ language }, cookieStore, library] = await Promise.all([
    getCopy(),
    cookies(),
    getPublishedLibrary(),
  ]);
  const defaultOpen = cookieStore.get('sidebar_state')?.value !== 'false';
  return (
    <html
      lang={language}
      style={{ viewTransitionName: 'root' }}
      suppressHydrationWarning>
      <body
        className={`${firaCode.variable} ${firaCodeMono.variable} ${montserrat.variable} ${poppins.variable} flex min-h-screen flex-col scroll-smooth antialiased`}>
        <LanguageProvider language={language}>
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange>
            <VaultSidebar initial={library} defaultOpen={defaultOpen}>
              <VaultFrame language={language} reading>
                {children}
              </VaultFrame>
            </VaultSidebar>
            <Toaster position="top-right" richColors />
          </ThemeProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
