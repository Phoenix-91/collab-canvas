export const SERVER = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:4000').replace(
  /\/+$/,
  '',
);
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && !headers.has('Content-Type'))
    headers.set('Content-Type', 'application/json');
  let response: Response;
  try {
    response = await fetch(SERVER + '/api' + path, {
      ...options,
      credentials: 'include',
      headers,
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }
  if (response.status === 204) return undefined as T;
  const body = await response.json().catch(() => {
    throw new Error(
      `The server returned an invalid response (${response.status}). Please try again.`,
    );
  });
  if (!response.ok)
    throw new Error(body?.error?.message || 'Something went wrong. Please try again.');
  return body?.data as T;
}
