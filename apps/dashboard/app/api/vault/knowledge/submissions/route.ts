import { knowledgeRequest } from '@/lib/vault/knowledge/session-request';
import { submission, submitKnowledge } from '@/lib/vault/knowledge/submissions';

export async function POST(request: Request) {
  return knowledgeRequest(request, submission, submitKnowledge, 64 * 1024);
}
