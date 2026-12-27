import type { NextFunction, Request, Response } from 'express';
import type { ZodType, z } from 'zod';

/** Error with an HTTP status that the error handler turns into a JSON response. */
export class ApiError extends Error {
  status: number;
  extra?: Record<string, unknown>;

  constructor(status: number, message: string, extra?: Record<string, unknown>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.extra = extra;
  }
}

/** Validate a request body against a zod schema, throwing a 400 ApiError with a readable message. */
export function parseBody<S extends ZodType>(schema: S, data: unknown): z.infer<S> {
  const result = schema.safeParse(data ?? {});
  if (!result.success) {
    const issues = result.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    const first = issues[0];
    const message = first ? (first.path ? `${first.path}: ${first.message}` : first.message) : 'Invalid request.';
    throw new ApiError(400, message, { issues });
  }
  return result.data;
}

/** Parse a positive integer route/query param. */
export function intParam(value: unknown, name = 'id'): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new ApiError(400, `Invalid ${name}.`);
  return n;
}

/** Reject cross-site state-changing requests. Allows same-host, localhost and configured client origin. */
export function originCheck(extraAllowed: string[]) {
  const localHosts = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
  return (req: Request, res: Response, next: NextFunction) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const origin = req.headers.origin;
    if (!origin) return next();

    let parsed: URL;
    try {
      parsed = new URL(origin);
    } catch {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const allowed =
      extraAllowed.includes(origin) ||
      localHosts.has(parsed.hostname) ||
      parsed.host === req.headers.host;
    if (allowed) return next();
    return res.status(403).json({ error: 'Request origin is not allowed.' });
  };
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ApiError) {
    res.status(err.status).json({ error: err.message, ...(err.extra ?? {}) });
    return;
  }
  if (err && typeof err === 'object' && (err as { type?: string }).type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Request body is not valid JSON.' });
    return;
  }
  if (err && typeof err === 'object' && (err as { type?: string }).type === 'entity.too.large') {
    res.status(413).json({ error: 'Request body is too large.' });
    return;
  }
  console.error('[unhandled error]', err);
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
}
