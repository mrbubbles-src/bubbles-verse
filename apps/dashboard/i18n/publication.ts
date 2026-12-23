import type { Language } from '@bubbles/ui/lib/languages';

import { copy } from './copy';

/** Website validators and the publishing API return German messages. Only
 * match known templates. Names inserted by the author stay verbatim. */
export function publicationMessage(message: string, language: Language) {
  if (language === 'de') return message;
  const { t, label } = copy.en;
  const period = /^Prüfe den Zeitraum der Rolle (\d+)\.$/.exec(message);
  if (period) return t('Prüfe den Zeitraum der Rolle {0}.', period[1]!);
  const date =
    /^Prüfe das Datum für Rolle (\d+) \(MM\.JJJJ oder JJJJ\)\.$/.exec(message);
  if (date)
    return t('Prüfe das Datum für Rolle {0} (MM.JJJJ oder JJJJ).', date[1]!);
  const role =
    /^Ergänze Titel und Beschreibung für Rolle (\d+) auf (Deutsch|Englisch)\.$/.exec(
      message
    );
  if (role)
    return t(
      'Ergänze Titel und Beschreibung für Rolle {0} auf {1}.',
      role[1]!,
      label(role[2]!)
    );
  const link =
    /^Löse zuerst die Verknüpfung in „(.+)“ und veröffentliche das Projekt erneut\.$/u.exec(
      message
    );
  if (link)
    return t(
      'Löse zuerst die Verknüpfung in „{0}“ und veröffentliche das Projekt erneut.',
      link[1]!
    );
  const length =
    /^Mit diesem Namen wird ein Text bei „(.+)“ zu lang\. Kürze zuerst den Projekttext\.$/u.exec(
      message
    );
  if (length)
    return t(
      'Mit diesem Namen wird ein Text bei „{0}“ zu lang. Kürze zuerst den Projekttext.',
      length[1]!
    );
  return label(message);
}
