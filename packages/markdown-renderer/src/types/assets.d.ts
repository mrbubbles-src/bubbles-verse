declare module '*.webp' {
  import type { StaticImageData } from 'next/image';

  const value: StaticImageData;
  export default value;
}
