export interface WebsiteProject {
  id: string;
  title: string;
  description: string;
  image?: string;
  live?: string;
  github?: string;
  /** A lower number places a pinned project earlier in the selection. */
  pin?: number;
}

export const projects: WebsiteProject[] = [
  {
    id: 'vault',
    title: 'The Coding Vault',
    description:
      'Wie ging das noch mal? Hier sammle ich Codebeispiele und schreibe auf, wie ich Probleme bei der Webentwicklung löse.',
    image: '/images/vaulty-am-schreibtisch.webp',
    live: 'https://thecodingvault.mrbubbles-src.dev',
    github:
      'https://github.com/mrbubbles-src/bubbles-verse/tree/main/apps/the-coding-vault',
    pin: 1,
  },
  {
    id: 'teacherbuddy',
    title: 'TeacherBuddy',
    description:
      'Wer ist als Nächstes dran? Wer arbeitet mit wem? Für solche Fragen habe ich mir kleine Tools für den Unterricht gebaut.',
    image: '/images/teacherbuddy.webp',
    live: 'https://teacherbuddy.mrbubbles-src.dev',
    github: 'https://github.com/mrbubbles-src/teacherbuddy',
    pin: 2,
  },
  {
    id: 'generator',
    title: 'Bubbles Express Generator',
    description: 'Ein Express-Projekt direkt im Terminal starten.',
    image: '/images/bubbles-express.png',
    github: 'https://github.com/mrbubbles-src/bubbles-express-generator',
  },
];
