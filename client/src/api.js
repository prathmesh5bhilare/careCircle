const apiBase = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
export const socketUrl = import.meta.env.VITE_SOCKET_URL || undefined;
export const sessionKey = 'carecircle-session';

export async function request(path, { method = 'GET', body, token, member, blob = false, signal } = {}) {
  const multipart = body instanceof FormData;
  const result = await fetch(apiBase + '/api' + path, {
    method, signal,
    headers: {
      ...(token && { Authorization: 'Bearer ' + token, 'X-Care-Member':member||sessionStorage.getItem('care-member')||'self' }),
      ...(body !== undefined && !multipart && { 'Content-Type': 'application/json' })
    },
    body: multipart ? body : body === undefined ? undefined : JSON.stringify(body)
  });
  if (!result.ok) {
    const contentType = result.headers.get('content-type') || '';
    const payload = contentType.includes('application/json')
      ? await result.json().catch(() => ({}))
      : {};
    const fallback =
      !apiBase && import.meta.env.PROD && !contentType.includes('application/json')
        ? 'API server is not configured for this Vercel deployment (missing VITE_API_URL).'
        : 'The service is temporarily unavailable.';
    throw Object.assign(new Error(payload.error || fallback), { status: result.status });
  }
  if (result.status === 204) return null;
  return blob ? result.blob() : result.json();
}

