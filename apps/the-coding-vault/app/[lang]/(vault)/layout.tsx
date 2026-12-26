import type { Metadata } from 'next';

import { getVaultMetadataBase } from '@/lib/metadata';
import { home, vaultMetadata } from '@/lib/social';

import { Fira_Code, Fira_Mono, Montserrat, Poppins } from 'next/font/google';
import { cookies } from 'next/headers';

import { Footer } from '@bubbles/footer';
import { LanguageProvider } from '@bubbles/ui/components/language-provider';
import { SidebarProvider } from '@bubbles/ui/shadcn/sidebar';
import { Toaster } from '@bubbles/ui/shadcn/sonner';

import Navbar from '@/components/layout/general/navbar';
import VaultSidebar from '@/components/layout/vault/sidebar/vault-sidebar';
import { ThemeProvider } from '@/context/theme-provider';
import { getCopy } from '@/i18n/server';

import '@bubbles/markdown-renderer/styles/renderer';
import '@bubbles/ui/globals.css';
import '@/app/globals.css';

import { getCachedCategories } from '@/lib/cache';

import { ICategories } from '@/types/types';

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
  const { language } = await getCopy();
  const cookieStore = await cookies();
  const defaultOpen = cookieStore.get('sidebar_state')?.value === 'true';
  const categories: Array<ICategories> = await getCachedCategories();
  return (
    <html lang={language} suppressHydrationWarning>
      <body
        className={`${firaCode.variable} ${firaCodeMono.variable} ${montserrat.variable} ${poppins.variable} flex min-h-screen flex-col scroll-smooth antialiased`}>
        <LanguageProvider language={language}>
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange>
            <SidebarProvider defaultOpen={defaultOpen}>
              <VaultSidebar categories={categories} />
              <div className="flex min-w-0 flex-1 flex-col px-2 py-2 md:px-0 md:pr-2">
                <Navbar />
                <main className="flex w-full flex-1 flex-col place-self-center px-1 pt-2 md:px-0">
                  {children}
                  <Toaster position="top-right" richColors />
                </main>
                <Footer app="the-coding-vault" language={language} />
              </div>
            </SidebarProvider>
          </ThemeProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
