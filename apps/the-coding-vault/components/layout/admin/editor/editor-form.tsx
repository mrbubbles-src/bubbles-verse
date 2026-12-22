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
  categories: ICategories[];
}) => {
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
        toast.error('It is required to have at least one block in the editor.');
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
        toast.error(`${errorText.message || 'Failed to save entry.'}`);
        return;
      }
      const data = await response.json();
      toast.success(`${data.message || 'Entry saved successfully!'}`);
    } catch {
      toast.error('An error occurred while saving the entry.');
    }
  };

  return (
    <>
      <Form {...form}>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
          <FormField
            control={form.control}
            name="title"
            rules={{ required: 'Titel ist erforderlich' }}
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-lg font-bold">Titel</FormLabel>
                <FormControl>
                  <Input
                    className="text-lg"
                    placeholder="Titel eingeben"
                    {...field}
                  />
                </FormControl>
                <FormDescription className="min-h-[3rem] text-base font-semibold">
                  Dies ist der Titel deines Eintrags. Er sollte beschreibend und
                  prägnant sein.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="slug"
            rules={{ required: 'Slug ist erforderlich' }}
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-lg font-bold">Slug</FormLabel>
                <FormControl>
                  <Input
                    className="text-lg"
                    placeholder="Eintrags-Slug eingeben"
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
                  Der Slug ist eine URL-freundliche Version des Titels. Zum
                  Beispiel &quot;mein-erster-eintrag&quot;.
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
                  Sortierreihenfolge
                </FormLabel>
                <FormControl>
                  <Input
                    className="text-lg"
                    placeholder="Sortierreihenfolge eingeben"
                    type="number"
                    {...field}
                  />
                </FormControl>
                <FormDescription className="min-h-[3rem] text-base font-semibold">
                  Aktuell ist{' '}
                  <span className="font-bold text-primary">{maxOrder}</span> der
                  höchste{' '}
                  <span className="font-bold text-primary">Ordnungswert</span>{' '}
                  für die Sortierung von Vault-Einträgen. Wenn du es unverändert
                  lässt, wird es standardmäßig auf{' '}
                  <span className="font-bold text-primary">{maxOrder + 1}</span>{' '}
                  gesetzt.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="categoryId"
            rules={{ required: 'Kategorie ist erforderlich' }}
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-lg font-bold">Kategorie</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger className="cursor-pointer text-lg">
                      <SelectValue
                        className=""
                        placeholder="Wähle eine Kategorie"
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
                  Wähle eine Kategorie für deinen Eintrag. Dies hilft bei der
                  Organisation deiner Inhalte.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="description"
            rules={{ required: 'Beschreibung ist erforderlich' }}
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-lg font-bold">
                  Beschreibung
                </FormLabel>
                <FormControl>
                  <Textarea
                    className="text-lg"
                    placeholder="Beschreibung eingeben"
                    {...field}
                  />
                </FormControl>
                <FormDescription className="min-h-[3rem] text-base font-semibold">
                  Dies ist die Beschreibung deines Eintrags. Sie sollte mehr
                  Kontext und Details liefern, jedoch auch prägnant sein. Sie
                  wird in den Open Graph Metadaten für Social Media Sharing
                  verwendet.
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
                <span>Speichern...</span>
              </span>
            ) : (
              'Eintrag speichern'
            )}
          </Button>
        </form>
      </Form>
    </>
  );
};

export default EditorForm;
