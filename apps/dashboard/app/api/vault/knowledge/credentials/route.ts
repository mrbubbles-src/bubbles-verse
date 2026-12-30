import {
  credentialCommand,
  runCredentialCommand,
} from '@/lib/vault/knowledge/credentials';
import { knowledgeRequest } from '@/lib/vault/knowledge/session-request';

export async function POST(request: Request) {
  return knowledgeRequest(request, credentialCommand, runCredentialCommand);
}
