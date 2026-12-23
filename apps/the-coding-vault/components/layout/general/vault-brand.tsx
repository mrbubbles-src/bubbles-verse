import Image from 'next/image';

import Logo from '@/public/images/homelogo.png';
import Icon from '@/public/images/icon.png';

/** Shows the full wordmark in either sidebar, switching to Vaulty's face on collapse. */
export function VaultBrand() {
  return (
    <>
      <Image
        src={Icon}
        alt="The Coding Vault"
        width={32}
        height={32}
        className="hidden group-data-[collapsible=icon]:block"
      />
      <Image
        src={Logo}
        alt="The Coding Vault"
        width={182}
        height={70}
        className="mx-auto h-auto max-w-full group-data-[collapsible=icon]:hidden"
      />
    </>
  );
}
