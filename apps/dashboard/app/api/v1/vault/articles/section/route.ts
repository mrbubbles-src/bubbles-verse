import { apiRequest } from '@/lib/vault/knowledge/agent/operations';

export async function POST(request: Request) {
  return apiRequest(request, 'get_article_section');
}
