export class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;

  constructor(status: number, message: string, data: Record<string, unknown> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown;
}

/** Shared response handling for JSON and image-upload requests. */
async function parseResponse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let data: unknown = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = {};
    }
  }

  if (!res.ok) {
    const record = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
    const message = typeof record.error === 'string' ? record.error : `Request failed (${res.status}).`;
    throw new ApiError(res.status, message, record);
  }
  return data as T;
}

/** Fetch wrapper for the EaseCart API. Throws ApiError with the server's message. */
export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body } = options;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Make sure the API is running and try again.');
  }
  return parseResponse<T>(res);
}

/** Upload a product image file (admin only). Returns the public URL to save on the product. */
export async function uploadProductImage(file: File): Promise<{ image: string }> {
  let res: Response;
  try {
    res = await fetch('/api/admin/uploads', {
      method: 'POST',
      headers: { 'Content-Type': file.type },
      body: file,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Make sure the API is running and try again.');
  }
  return parseResponse<{ image: string }>(res);
}

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return 'Something went wrong. Please try again.';
}
