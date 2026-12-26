import VaultEntrySkeleton from '@/components/ui/loading/vault-entry-skeleton';
import { getCopy } from '@/i18n/server';

export default async function Loading() {
  const { t } = await getCopy();
  return (
    <section className="container mx-auto min-w-0 p-2">
      <noscript>
        <div className="mx-auto max-w-xl space-y-4 py-8 leading-relaxed">
          <h1 className="text-3xl font-bold">The Coding Vault</h1>
          <p>{t('Notizen und Beispiele aus der Webentwicklung.')}</p>
          <p>
            {t(
              'Aktiviere JavaScript, um die Beiträge zu öffnen. Die Sprache der Oberfläche ändert den Originaltext der Beiträge nicht.'
            )}
          </p>
        </div>
      </noscript>
      <div className="[@media(scripting:none)]:hidden">
        <VaultEntrySkeleton />
      </div>
    </section>
  );
}
