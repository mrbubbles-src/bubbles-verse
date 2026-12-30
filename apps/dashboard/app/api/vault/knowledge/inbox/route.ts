import { inboxCommand, runInboxCommand } from '@/lib/vault/knowledge/inbox';
import { knowledgeRequest } from '@/lib/vault/knowledge/session-request';

export async function POST(request: Request) {
  return knowledgeRequest(request, inboxCommand, runInboxCommand, 64 * 1024);
}
