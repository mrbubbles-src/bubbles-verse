import { mcpRequest } from '@/lib/vault/knowledge/agent/mcp';

export async function POST(request: Request) {
  return mcpRequest(request);
}
