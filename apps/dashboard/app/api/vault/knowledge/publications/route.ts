import {
  publicationCommand,
  reviewPublication,
} from '@/lib/vault/knowledge/publications/review';
import { knowledgeRequest } from '@/lib/vault/knowledge/session-request';

export async function POST(request: Request) {
  return knowledgeRequest(
    request,
    publicationCommand,
    reviewPublication,
    64 * 1024
  );
}
