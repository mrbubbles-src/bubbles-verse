import type { IAuthorInfo } from '@/types/types';

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@bubbles/ui/shadcn/tooltip';

import VaultAuthorAvatar from '@/components/layout/vault/vault-author/vault-author-avatar';
import VaultAuthorSocials from '@/components/layout/vault/vault-author/vault-author-socials';

/** Display the published profile and only the contact links the author supplied. */
const VaultAuthorCard = ({ author }: { author: IAuthorInfo }) => {
  return (
    <article className="flex w-full items-center gap-4 rounded-md bg-sidebar p-4 text-pretty shadow-md">
      <VaultAuthorAvatar
        avatarSrc={author.avatar || ''}
        authorName={author.name || ''}
      />
      <section className="flex flex-col gap-2">
        <section>
          <h2 className="text-2xl">{author.name}</h2>
          {author.email && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <a
                    href={`mailto:${author.email}`}
                    className="cursor-pointer py-2 text-sm font-semibold underline underline-offset-4 duration-300 ease-in-out hover:text-primary/80 transition-colors motion-reduce:transition-none">
                    {author.email}
                  </a>
                }
              />
              <TooltipContent className="TooltipContent z-[1001] max-w-[20rem] font-bold text-pretty md:max-w-full">
                Hast du Fragen? Schick mir doch einfach eine E-Mail!
              </TooltipContent>
            </Tooltip>
          )}
        </section>
        <section className="flex max-w-[20rem] flex-wrap gap-x-1.5 gap-y-1">
          {author.authorSocials && (
            <VaultAuthorSocials authorSocials={author.authorSocials} />
          )}
        </section>
      </section>
    </article>
  );
};

export default VaultAuthorCard;
