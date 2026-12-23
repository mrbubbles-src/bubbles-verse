import { transformAvatar } from '@/lib/utils';

import { Avatar, AvatarFallback, AvatarImage } from '@bubbles/ui/shadcn/avatar';

interface VaultAuthorAvatarProps {
  avatarSrc: string;
  authorName: string;
}

const VaultAuthorAvatar = ({
  avatarSrc,
  authorName,
}: VaultAuthorAvatarProps) => {
  return (
    <Avatar className="size-15 place-self-start ring-2 ring-primary ring-offset-2 transition-transform duration-300 ease-in-out motion-safe:hover:scale-105 motion-reduce:transition-none">
      {avatarSrc && (
        <a href={avatarSrc} target="_blank" rel="noopener noreferrer">
          <AvatarImage
            src={transformAvatar(avatarSrc)}
            alt={authorName}
            className="object-cover object-center"
          />
        </a>
      )}
      <AvatarFallback className="text-xs">{authorName}</AvatarFallback>
    </Avatar>
  );
};

export default VaultAuthorAvatar;
