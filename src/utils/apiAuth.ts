import { auth } from '../lib/firebase';

export async function getAuthHeaders(extra: Record<string, string> = {}): Promise<Record<string, string>> {
  const headers: Record<string, string> = { ...extra };
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && !headers['X-Timezone'] && !headers['x-timezone']) {
      headers['X-Timezone'] = tz;
    }
  } catch {
    // Fallback to server timezone when Intl timezone is unavailable
  }
  try {
    const currentUser = auth.currentUser;
    if (currentUser) {
      const token = await currentUser.getIdToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }
  } catch {
    // Proceed as cookie-identified guest if token fetch fails
  }
  return headers;
}

