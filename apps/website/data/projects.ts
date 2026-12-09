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
    description: 'Codebeispiele und Notizen aus der Webentwicklung.',
    image: '/images/vaulty.png',
    live: 'https://thecodingvault.mrbubbles-src.dev',
    github:
      'https://github.com/mrbubbles-src/bubbles-verse/tree/main/apps/the-coding-vault',
    pin: 1,
  },
  {
    id: 'teacherbuddy',
    title: 'TeacherBuddy',
    description:
      'Kleine Werkzeuge für meinen Unterricht, vom Namensgenerator bis zur Gruppeneinteilung.',
    image: '/images/teacherbuddy.png',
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
  {
    id: 'booknook',
    title: 'bookNook',
    description: 'Eine App für die eigene Büchersammlung.',
    image: '/images/book-nook.jpg',
    live: 'https://roomtwenty-booknook.vercel.app/',
    github:
      'https://github.com/mrbubbles-src/dci-final-project-roomtwenty-booknook',
  },
];
