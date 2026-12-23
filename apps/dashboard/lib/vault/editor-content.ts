import * as z from 'zod';

const listItem = z.object({
  content: z.string(),
  get items(): z.ZodOptional<z.ZodArray<typeof listItem>> {
    return z.array(listItem).optional();
  },
  meta: z.object({ checked: z.boolean().optional() }).optional(),
});

const codeData = z.object({
  code: z.string(),
  language: z.string().optional(),
  filename: z.string().optional(),
});

const blockDataSchemas = {
  paragraph: z.object({ text: z.string() }),
  header: z.object({ level: z.int().min(1).max(6), text: z.string() }),
  list: z.object({
    style: z.enum(['ordered', 'unordered', 'checklist']),
    items: z.array(listItem),
  }),
  code: codeData,
  codeBox: codeData,
  quote: z.object({ text: z.string(), caption: z.string().optional() }),
  alert: z.object({ message: z.string(), type: z.string().optional() }),
  delimiter: z.object({}),
  toggle: z.object({
    text: z.string().optional(),
    items: z.int().nonnegative().optional(),
  }),
  table: z.object({
    content: z.array(z.array(z.string())),
    withHeadings: z.boolean().optional(),
  }),
  embed: z.object({
    embed: z.string().optional(),
    caption: z.string().optional(),
  }),
  image: z.object({
    caption: z.string().optional(),
    file: z
      .object({
        url: z.string().optional(),
        width: z.number().optional(),
        height: z.number().optional(),
        original_filename: z.string().optional(),
        public_id: z.string().optional(),
      })
      .optional(),
  }),
};

function isBlockType(type: string): type is keyof typeof blockDataSchemas {
  return Object.hasOwn(blockDataSchemas, type);
}

const editorBlock = z
  .object({
    id: z
      .string()
      .regex(/^[A-Za-z0-9_.:-]*$/)
      .optional(),
    type: z.string(),
    data: z.record(z.string(), z.json()),
  })
  .catchall(z.json())
  .refine(
    ({ type, data }) =>
      isBlockType(type) && blockDataSchemas[type].safeParse(data).success,
    { error: 'Der Editorblock enthält ungültige Daten.', path: ['data'] }
  );

/** Validates the fields the MDX serializer consumes and preserves additional EditorJS metadata. */
export const vaultEntryEditorContentSchema = z
  .object({
    blocks: z.array(editorBlock),
    time: z.union([z.number(), z.string()]).optional(),
    version: z.string().optional(),
  })
  .catchall(z.json());
