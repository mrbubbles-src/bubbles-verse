import 'server-only';

import type { z } from 'zod';

import type { KnowledgeContext } from '../database';
import { KnowledgeError } from '../database';
import { knowledgeReply } from '../responses';
import {
  articleInput,
  readInContext,
  searchInContext,
  searchInput,
  sectionInput,
} from '../retrieval';
import { articleUpdate, newArticle, submitInContext } from '../submissions';
import { agentRequest } from './request';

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
  search_vault: operation(searchInput, searchInContext),
  get_article: operation(articleInput, readInContext),
  get_article_section: operation(sectionInput, readInContext),
  submit_article: operation(newArticle, submitInContext),
  submit_update: operation(articleUpdate, submitInContext),
};

export function apiRequest(request: Request, name: keyof typeof operations) {
  return agentRequest(request, 'api', async (ctx, body) =>
    knowledgeReply(await operations[name].execute(ctx, body))
  );
}
