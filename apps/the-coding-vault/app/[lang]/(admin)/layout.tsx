import type { Metadata } from 'next';

import { getVaultMetadataBase } from '@/lib/metadata';
import { home, vaultMetadata } from '@/lib/social';

import { Fira_Code, Fira_Mono, Montserrat, Poppins } from 'next/font/google';
import { cookies } from 'next/headers';

import { Footer } from '@bubbles/footer';
import { LanguageProvider } from '@bubbles/ui/components/language-provider';
import { SidebarProvider } from '@bubbles/ui/shadcn/sidebar';
import { Toaster } from '@bubbles/ui/shadcn/sonner';

import AdminSidebar from '@/components/layout/admin/sidebar/admin-sidebar';
import Navbar from '@/components/layout/general/navbar';
import { ThemeProvider } from '@/context/theme-provider';
import { getCopy } from '@/i18n/server';

import '@bubbles/ui/globals.css';
import '@/app/globals.css';

export const dynamic = 'force-dynamic';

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
    robots: { index: false, follow: false },
    other: {
      'apple-mobile-web-app-title': 'The Coding Vault',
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
              <AdminSidebar />
              <div className="flex min-w-0 flex-1 flex-col px-2 py-2 md:px-0 md:pr-2">
                <Navbar />
                <main className="flex flex-1 flex-col px-1 pt-2 md:px-0">
                  {children}
                </main>
                <Footer app="the-coding-vault" language={language} />
              </div>
            </SidebarProvider>
            <Toaster richColors position="top-right" />
          </ThemeProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
