import { socialIcons } from '@/lib/icon-map';

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@bubbles/ui/shadcn/tooltip';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

import { TSocialIcons } from '@/types/types';

interface VaultAuthorSocialsProps {
  authorSocials: {
    website?: string;
    github?: string;
    linkedin?: string;
    codepen?: string;
    stackoverflow?: string;
    youtube?: string;
    twitter?: string;
    twitch?: string;
    discord?: string;
    instagram?: string;
    tiktok?: string;
    facebook?: string;
  };
}

const VaultAuthorSocials = ({ authorSocials }: VaultAuthorSocialsProps) => {
  const preferredOrder: TSocialIcons[] = [
    'website',
    'github',
    'linkedin',
    'codepen',
    'stackoverflow',
    'youtube',
    'twitter',
    'twitch',
    'discord',
    'instagram',
    'tiktok',
    'facebook',
  ];
  return (
    <>
      {preferredOrder
        .filter((key) => authorSocials[key])
        .map((key) => {
          const value = authorSocials[key];
          const icon = socialIcons[key];

          if (!value || !icon) return null;

          return (
            <Tooltip key={key}>
              <TooltipTrigger
                render={
                  <a
                    href={value}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cursor-pointer text-xl transition-colors duration-300 ease-in-out hover:text-primary/80 motion-reduce:transition-none"
                    aria-label={key}>
                    <FontAwesomeIcon icon={icon} className="p-2" />
                  </a>
                }
              />
              <TooltipContent className="TooltipContent z-[1001] max-w-[20rem] font-bold text-pretty md:max-w-full">
                {value}
              </TooltipContent>
            </Tooltip>
          );
        })}
    </>
  );
};

export default VaultAuthorSocials;
