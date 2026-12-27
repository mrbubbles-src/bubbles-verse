import type { TSocialIcons } from '@/types/types';

import {
  faCodepen,
  faDiscord,
  faGithub,
  faInstagram,
  faLinkedin,
  faSquareFacebook,
  faStackOverflow,
  faTiktok,
  faTwitch,
  faXTwitter,
  faYoutube,
  IconDefinition,
} from '@fortawesome/free-brands-svg-icons';
import { faGlobe } from '@fortawesome/free-solid-svg-icons';

export const socialIcons: Record<TSocialIcons, IconDefinition> = {
  website: faGlobe,
  github: faGithub,
  linkedin: faLinkedin,
  codepen: faCodepen,
  stackoverflow: faStackOverflow,
  youtube: faYoutube,
  twitter: faXTwitter,
  twitch: faTwitch,
  discord: faDiscord,
  instagram: faInstagram,
  tiktok: faTiktok,
  facebook: faSquareFacebook,
};
