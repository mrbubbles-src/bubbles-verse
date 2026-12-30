import 'server-only';

import type { z } from 'zod';

import type { KnowledgeContext } from '../database';
import { KnowledgeError } from '../database';
import { knowledgeReply } from '../responses';
import {
  articleSchema,
  read,
  search,
  searchSchema,
  section,
  sectionSchema,
} from './read';
import { agentRequest } from './request';
import { create, createSchema, update, updateSchema } from './write';

function operation<S extends z.ZodType>(
  schema: S,
  run: (context: KnowledgeContext, input: z.output<S>) => Promise<object>
) {
  return {
    schema,
    async execute(context: KnowledgeContext, body: unknown) {
      const input = schema.safeParse(body);
      if (!input.success) throw new KnowledgeError('invalid');
      return run(context, input.data);
    },
  };
}

export const operations = {
  search_vault: operation(searchSchema, search),
  get_article: operation(articleSchema, read),
  get_article_section: operation(sectionSchema, section),
  submit_article: operation(createSchema, create),
  submit_update: operation(updateSchema, update),
};

export function apiRequest(request: Request, name: keyof typeof operations) {
  return agentRequest(request, 'api', async (ctx, body) =>
    knowledgeReply(await operations[name].execute(ctx, body))
  );
}
