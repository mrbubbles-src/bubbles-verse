import Image from 'next/image';

import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@bubbles/ui/shadcn/tabs';

import '@/app/mascots.css';

const siblings = [
  {
    id: 'buddy',
    name: 'Buddy',
    story:
      'Buddy hilft mir im Unterricht. Mit TeacherBuddy kann ich zum Beispiel eine Klasse in Gruppen aufteilen oder jemanden auslosen.',
  },
  {
    id: 'vaulty',
    name: 'Vaulty',
    story:
      'Vaulty ist die Bewahrerin des Wissens. In The Coding Vault passt sie auf all die Codebeispiele und Erklärungen auf, die ich später wiederfinden will.',
  },
  {
    id: 'dotty',
    name: 'Dotty',
    story:
      'Eigentlich heißt er Dotbert, aber alle sagen Dotty. „Nur fünf Minuten spazieren gewesen? Das zählt.“ Genau dafür ist er bei It Counts da.',
  },
  {
    id: 'dashboard',
    name: 'Dashboard',
    story:
      'Einen Namen hat das vierte Geschwisterchen noch nicht. Im Dashboard hilft es mir, Artikel zu schreiben und den Überblick über die Apps zu behalten.',
  },
];

/** Lets visitors discover the siblings with taps, clicks or the arrow keys. */
export function MascotFamily() {
  return (
    <section className="mascots" aria-labelledby="mascots-title">
      <div className="wrap">
        <div>
          <h2 id="mascots-title">Das Bubbles-Verse</h2>
          <p>
            Was die vier miteinander zu tun haben? Für mich sind die kleinen
            Helfer meiner Apps Geschwister. Und die brauchen natürlich ihr
            eigenes Universum.
          </p>
        </div>
        <Tabs defaultValue="vaulty" className="siblings">
          <TabsList aria-label="Die Maskottchen" activateOnFocus variant="line">
            {siblings.map(({ id, name }) => (
              <TabsTrigger key={id} value={id}>
                <Image
                  src={`/images/mascots/${id}.webp`}
                  width={160}
                  height={132}
                  sizes="(max-width: 640px) 20vw, 130px"
                  alt=""
                />
                {name}
              </TabsTrigger>
            ))}
          </TabsList>
          {siblings.map(({ id, story }) => (
            <TabsContent key={id} value={id}>
              <p>{story}</p>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </section>
  );
}
