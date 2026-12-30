import { knowledgeRequest } from '@/lib/vault/knowledge/session-request';
import { spaceCommand } from '@/lib/vault/knowledge/space-command';
import { runSpaceCommand } from '@/lib/vault/knowledge/spaces';

export async function POST(request: Request) {
  return knowledgeRequest(request, spaceCommand, runSpaceCommand);
}
