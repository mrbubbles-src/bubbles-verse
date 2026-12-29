'use client';

import { toast } from '@bubbles/ui/lib/sonner';
import { Button } from '@bubbles/ui/shadcn/button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@bubbles/ui/shadcn/form';
import { Input } from '@bubbles/ui/shadcn/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@bubbles/ui/shadcn/select';
import { Textarea } from '@bubbles/ui/shadcn/textarea';
import { OutputData } from '@editorjs/editorjs';
import { useForm } from 'react-hook-form';

import Spinner from '@/components/ui/loading/spinner';
import { useCopy } from '@/i18n/client';
import { ICategories } from '@/types/types';

interface IEditorFormValues {
  title: string;
  slug: string;
  categoryId: string;
  order: number;
  description: string;
}

const EditorForm = ({
  editorOutput,
  maxOrder,
  categories = [],
}: {
  editorOutput: () => Promise<OutputData | undefined>;
  maxOrder: number;
  categories: Pick<ICategories, 'id' | 'name'>[];
}) => {
  const { t, label } = useCopy();

  const form = useForm<IEditorFormValues>({
    defaultValues: {
      title: '',
      slug: '',
      categoryId: '',
      order: maxOrder + 1 || 0,
      description: '',
    },
  });

  const {
    handleSubmit,
    formState: { isSubmitting },
  } = form;
  const onSubmit = async (values: IEditorFormValues) => {
    try {
      const content = await editorOutput();
      if (!content?.blocks.length) {
        toast.error(t('Füge mindestens einen Block im Editor ein.'));
        return;
      }
      const response = await fetch('/api/vault/save-entry', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ...values, content: JSON.stringify(content) }),
      });
      if (!response.ok) {
        const errorText = await response.json();
        toast.error(
          errorText.message
            ? label(errorText.message)
            : t('Eintrag konnte nicht gespeichert werden.')
        );
        return;
      }
      const data = await response.json();
      toast.success(
        data.message
          ? label(data.message)
          : t('Eintrag erfolgreich gespeichert!')
      );
    } catch {
      toast.error(t('Beim Speichern ist ein Fehler aufgetreten.'));
    }
  };

  return (
    <>
      <Form {...form}>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
          <FormField
            control={form.control}
            name="title"
            rules={{ required: t('Titel ist erforderlich') }}
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-lg font-bold">
                  {t('Titel')}
                </FormLabel>
                <FormControl>
                  <Input
                    className="text-lg"
                    placeholder={t('Titel eingeben')}
                    {...field}
                  />
                </FormControl>
                <FormDescription className="min-h-[3rem] text-base font-semibold">
                  {t(
                    'Dies ist der Titel deines Eintrags. Er sollte beschreibend und prägnant sein.'
                  )}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="slug"
            rules={{ required: t('Slug ist erforderlich') }}
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-lg font-bold">{t('Slug')}</FormLabel>
                <FormControl>
                  <Input
                    className="text-lg"
                    placeholder={t('Eintrags-Slug eingeben')}
                    {...field}
                    onBlur={(e) => {
                      const value = e.target.value;
                      const slug = value
                        .toLowerCase()
                        .trim()
                        .replace(/\s+/g, '-') // Leerzeichen in Bindestriche
                        .replace(/-{2,}/g, '-') // doppelte Bindestriche vermeiden
                        .replace(/[^a-z0-9-]/g, '') // nicht erlaubte Zeichen entfernen
                        .replace(/(^-+)|(-+$)/g, ''); // führende/abschließende Bindestriche entfernen
                      form.setValue('slug', slug);
                    }}
                  />
                </FormControl>
                <FormDescription className="min-h-[3rem] text-base font-semibold">
                  {t(
                    'Der Slug ist eine URL-freundliche Version des Titels. Zum Beispiel "mein-erster-eintrag".'
                  )}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="order"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-lg font-bold">
                  {t('Sortierreihenfolge')}
                </FormLabel>
                <FormControl>
                  <Input
                    className="text-lg"
                    placeholder={t('Sortierreihenfolge eingeben')}
                    type="number"
                    {...field}
                  />
                </FormControl>
                <FormDescription className="min-h-[3rem] text-base font-semibold">
                  {t(
                    'Aktuell ist {0} der höchste Ordnungswert. Ohne Änderung bekommt dieser Beitrag die Nummer {1}.',
                    maxOrder,
                    maxOrder + 1
                  )}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="categoryId"
            rules={{ required: t('Kategorie ist erforderlich') }}
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-lg font-bold">
                  {t('Kategorie')}
                </FormLabel>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger className="cursor-pointer text-lg">
                      <SelectValue
                        className=""
                        placeholder={t('Wähle eine Kategorie')}
                      />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem
                        className="cursor-pointer text-lg"
                        key={category.id}
                        value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormDescription className="min-h-[3rem] text-base font-semibold">
                  {t(
                    'Wähle eine Kategorie für deinen Eintrag. Dies hilft bei der Organisation deiner Inhalte.'
                  )}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="description"
            rules={{ required: t('Beschreibung ist erforderlich') }}
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-lg font-bold">
                  {t('Beschreibung')}
                </FormLabel>
                <FormControl>
                  <Textarea
                    className="text-lg"
                    placeholder={t('Beschreibung eingeben')}
                    {...field}
                  />
                </FormControl>
                <FormDescription className="min-h-[3rem] text-base font-semibold">
                  {t(
                    'Dies ist die Beschreibung deines Eintrags. Sie sollte mehr Kontext und Details liefern, jedoch auch prägnant sein. Sie wird in den Open Graph Metadaten für Social Media Sharing verwendet.'
                  )}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button
            type="submit"
            disabled={isSubmitting}
            size={'lg'}
            className="place-self-start text-lg font-bold">
            {isSubmitting ? (
              <span className="flex items-center gap-2">
                <Spinner />
                <span>{t('Speichern...')}</span>
              </span>
            ) : (
              t('Eintrag speichern')
            )}
          </Button>
        </form>
      </Form>
    </>
  );
};

export default EditorForm;
