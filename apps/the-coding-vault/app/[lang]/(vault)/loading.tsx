import VaultEntrySkeleton from '@/components/ui/loading/vault-entry-skeleton';

export default function Loading() {
  return (
    <section className="container mx-auto min-w-0 p-2">
      <VaultEntrySkeleton />
    </section>
  );
}
