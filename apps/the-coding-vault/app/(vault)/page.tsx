import Image from 'next/image';

import HomeLogo from '@/public/images/homelogo.png';

/** Shows the current Vault wordmark at its natural aspect ratio. */
export default function Home() {
  return (
    <header className="flex flex-col items-center justify-center">
      <h1>This is currently a Work in progress. Stay tuned</h1>
      <Image
        src={HomeLogo}
        alt="The Coding Vault mit Vaulty"
        className="my-8 h-auto w-full max-w-[600px]"
        sizes="(max-width: 768px) 90vw, 600px"
        preload
      />
    </header>
  );
}
