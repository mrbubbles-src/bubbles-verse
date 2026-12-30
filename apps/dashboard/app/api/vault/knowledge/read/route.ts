import {
  articleInput,
  readKnowledge,
  searchInput,
  searchKnowledge,
  sectionInput,
} from '@/lib/vault/knowledge/retrieval';
import { knowledgeRequest } from '@/lib/vault/knowledge/session-request';

import { z } from 'zod';

const read = z.union([searchInput, articleInput, sectionInput]);

export async function POST(request: Request) {
  return knowledgeRequest(request, read, (session, input) =>
    'itemId' in input
      ? readKnowledge(session, input)
      : searchKnowledge(session, input)
  );
}
