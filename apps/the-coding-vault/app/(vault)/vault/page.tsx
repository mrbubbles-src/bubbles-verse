import { library, vaultMetadata } from '@/lib/social';

export const metadata = vaultMetadata(library, []);

const VaultPage = () => {
  return (
    <div>
      <h1>
        This is currently a Placeholder Page. Please check back later and for
        the time being, click on the categories in the sidebar on your left!
      </h1>
    </div>
  );
};

export default VaultPage;
