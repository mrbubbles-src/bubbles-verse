import { protectedResource } from '@/lib/vault/knowledge/oauth/resource';

export function GET(request: Request) {
  return protectedResource(request);
}
