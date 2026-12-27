import type { Language } from '@/data/languages';

/** Public story for one mascot. The stable ID connects the sibling to its projects. */
export interface Mascot {
  id: string;
  name: string;
  image: string;
  alt?: string;
  line: string;
  story: string;
}

type MascotCopy = Pick<Mascot, 'alt' | 'line' | 'story'>;
type MascotEntry = Omit<Mascot, keyof MascotCopy> & {
  copy: Record<Language, MascotCopy>;
};

/** The first published entry opens by default. Names and artwork may change independently. */
const family: MascotEntry[] = [
  {
    id: 'buddy',
    name: 'Buddy',
    image: '/images/mascots/buddy.webp',
    copy: {
      de: {
        alt: 'Buddy, ein Buch mit Brille, Doktorhut und Klemmbrett.',
        line: '„Wer möchte denn mal?“',
        story:
          'Und wenn sich im Unterricht keiner meldet? Dann darf Buddy jemanden auslosen. Genau damit fing mein kleines Herzensprojekt am DCI an.',
      },
      en: {
        alt: 'Buddy, a book with glasses, a graduation cap and a clipboard.',
        line: '“Any volunteers?”',
        story:
          'And if nobody puts their hand up? Buddy can pick a name. That’s how my little passion project started back at DCI.',
      },
    },
  },
  {
    id: 'vaulty',
    name: 'Vaulty',
    image: '/images/mascots/vaulty.webp',
    copy: {
      de: {
        alt: 'Vaulty, ein violetter Tresor mit Buch und goldenem Schlüssel.',
        line: '„Das hast du doch schon mal gelöst.“',
        story:
          'Wo hab ich denn den Codeschnipsel von damals gelassen? Zum Glück gibt’s Vaulty. Als Bewahrerin des Wissens passt sie in The Coding Vault darauf auf.',
      },
      en: {
        alt: 'Vaulty, a purple safe holding a book and a golden key.',
        line: '“You’ve solved this one before.”',
        story:
          'Now, where did I put that snippet? Good thing I’ve got Vaulty. She’s the keeper of knowledge and looks after my code in The Coding Vault.',
      },
    },
  },
  {
    id: 'dotty',
    name: 'Dotty',
    image: '/images/mascots/dotty.webp',
    copy: {
      de: {
        alt: 'Dotty, eine kleine gelbe Figur mit einem leuchtenden Punkt über dem Kopf.',
        line: '„Doch. Das zählt.“',
        story:
          'Eigentlich heißt er Dotbert, aber alle nennen ihn Dotty. Wenn ich mal wieder denke, die fünf Minuten um den Block zählen doch gar nicht, weiß ich schon, was er sagt.',
      },
      en: {
        alt: 'Dotty, a little yellow character with a glowing dot overhead.',
        line: '“Yes, it counts.”',
        story:
          'His name is Dotbert, but everyone calls him Dotty. Whenever I catch myself thinking a five-minute walk around the block hardly counts, I know exactly what he’ll say.',
      },
    },
  },
  {
    id: 'dashboard',
    name: 'Orbit',
    image: '/images/mascots/dashboard.webp',
    copy: {
      de: {
        alt: 'Orbit, eine violette Sternenkugel mit Brille und Klemmbrett.',
        line: '„Moment, das ist doch was für Vaulty!“',
        story:
          'Im Dashboard laufen die Fäden zusammen. Orbit bringt meine Artikel zur richtigen App. Und das Klemmbrett? Das hat er sich von Buddy geliehen.',
      },
      en: {
        alt: 'Orbit, a purple orb full of stars with glasses and a clipboard.',
        line: '“Hang on, that one’s for Vaulty!”',
        story:
          'Everything comes together in the dashboard. Orbit makes sure my articles end up in the right app. The clipboard? He borrowed it from Buddy.',
      },
    },
  },
];

/** Resolve the story in the language of the requested page, retaining the shared fragment. */
export function mascotsFor(language: Language): Mascot[] {
  return family.map(({ copy, ...mascot }) => ({
    ...mascot,
    ...copy[language],
  }));
}
