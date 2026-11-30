const TOKEN_KEY = 'plan_hogaya_token';

export class ApiError extends Error {
  status: number;
  code: string;
  requestId?: string;

  constructor(status: number, code: string, message: string, requestId?: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || '/api/v1';
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let code = `HTTP_${res.status}`;
    let message = res.statusText || 'Request failed';
    let requestId: string | undefined;
    try {
      const payload = await res.json();
      if (payload?.error) {
        code = payload.error.code || code;
        message = payload.error.message || message;
        requestId = payload.error.request_id;
      }
    } catch {
      // ignore non-json responses
    }
    throw new ApiError(res.status, code, message, requestId);
  }

  return (await res.json()) as T;
}
