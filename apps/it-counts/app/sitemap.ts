import { resolveSiteUrl } from '@/lib/site-url';

import { isPreview, localizedSitemap } from '@bubbles/ui/lib/sitemap';

/** Activity history, eligibility screens and the legacy logging link are not landing pages. */
export default function sitemap() {
  return isPreview() ? [] : localizedSitemap(resolveSiteUrl(), ['/', '/about']);
}
