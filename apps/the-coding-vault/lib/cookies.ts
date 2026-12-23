import { cookies } from 'next/headers';

/** Read the sign-in token in server code without exposing a callable cookie action. */
export async function getCookie(name: 'token'): Promise<string | undefined> {
  const jar = await cookies();
  return jar.get(name)?.value;
}
