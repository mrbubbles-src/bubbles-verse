import Image from 'next/image';
import Link from 'next/link';

import {
  ArrowLeft01Icon,
  DoorOpenIcon,
  HugeiconsIcon,
} from '@bubbles/ui/lib/hugeicons';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@bubbles/ui/shadcn/tooltip';

import { getCopy } from '@/i18n/server';
import Vaulty from '@/public/images/vaulty.png';

const NotFound = async () => {
  const { t, href } = await getCopy();

  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-(--page-gap)">
      <h1 className="flex flex-col items-center justify-center gap-4 text-center sm:flex-row sm:text-left">
        <span className="text-7xl font-extrabold text-destructive motion-safe:animate-pulse">
          404
        </span>
        <span className="hidden text-9xl font-extralight sm:inline">|</span>
        <span className="text-xl">
          {t('Vaulty konnte den Eintrag nicht finden')}
        </span>
      </h1>
      <article className="relative flex flex-col items-center">
        <div className="relative max-w-xs rounded-xs bg-muted px-4 py-2 text-center text-muted-foreground">
          <p className="z-10 text-center text-lg font-semibold text-pretty">
            {t(
              'Hey! Der Eintrag den Du suchst ist vermutlich noch nicht fertig. Schau doch später nochmal vorbei!'
            )}
          </p>
          <div className="absolute -bottom-8 left-1/2 -z-10 -translate-x-1/2">
            <div className="absolute bottom-3 left-1/2 h-12 w-12 -translate-x-1/2 rotate-45 bg-muted" />
          </div>
        </div>
        <Image
          src={Vaulty}
          alt="Vaulty"
          width={400}
          height={400}
          placeholder="blur"
          blurDataURL={Vaulty.blurDataURL}
        />
        <Tooltip>
          <TooltipTrigger
            render={
              <Link
                href={{ pathname: href() }}
                className="group flex items-center justify-center gap-1 text-lg underline-offset-4 transition-colors duration-300 ease-in-out hover:text-primary/80">
                <HugeiconsIcon
                  icon={DoorOpenIcon}
                  strokeWidth={2}
                  className="size-10"
                />
                <HugeiconsIcon
                  icon={ArrowLeft01Icon}
                  strokeWidth={2}
                  className="size-14 text-primary transition-colors duration-300 ease-in-out group-hover:animate-none group-hover:text-foreground motion-safe:animate-caret-blink motion-reduce:transition-none"
                />
                <span className="font-bold underline underline-offset-4">
                  {t('Zurück zum Vault-Eingang!')}
                </span>
              </Link>
            }
          />
          <TooltipContent className="z-[1001] text-pretty">
            <p>{t('Zurück zum Vault-Eingang')}</p>
          </TooltipContent>
        </Tooltip>
      </article>
    </section>
  );
};

export default NotFound;
