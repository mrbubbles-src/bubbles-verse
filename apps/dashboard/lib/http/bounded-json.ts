import 'server-only';

/** Bound the actual payload as well as Content-Length, including chunked requests. */
export async function readBoundedJson(request: Request, limit: number) {
  if (
    request.headers.get('content-type')?.split(';')[0] !== 'application/json' ||
    Number(request.headers.get('content-length')) > limit
  )
    return null;
  const stream = request.body?.getReader();
  if (!stream) return null;
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let text = '';
  let size = 0;
  try {
    while (true) {
      const { value, done } = await stream.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await stream.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode()) as unknown;
  } catch {
    return null;
  } finally {
    stream.releaseLock();
  }
}
