import { getVaultMetadataBase } from '@/lib/metadata';

import { publicRobots } from '@bubbles/ui/lib/sitemap';

export default function robots() {
  return publicRobots(getVaultMetadataBase());
}
