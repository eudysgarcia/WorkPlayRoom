import { ERROR_MESSAGES } from '@sopa/shared';
import type { ApiErrorBody, ErrorCode } from '@sopa/shared';
import type { z } from 'zod';

const MAX_BODY_BYTES = 4096;

const STATUS: Readonly<Partial<Record<ErrorCode, number>>> = {
  UNAUTHORIZED: 401, FORBIDDEN_ORIGIN: 403, RATE_LIMITED: 429, ROOM_NOT_FOUND: 404, INTERNAL: 500,
};

export class HttpError extends Error {
  constructor(readonly code: ErrorCode) {
    super(ERROR_MESSAGES[code]);
    this.name = 'HttpError';
  }
}

export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
}

export function errorResponse(code: ErrorCode): Response {
  const body: ApiErrorBody = { error: { code, message: ERROR_MESSAGES[code] } };
  return json(body, STATUS[code] ?? 400);
}

export async function readBody<T extends z.ZodType>(request: Request, schema: T): Promise<z.output<T>> {
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) throw new HttpError('BAD_REQUEST');
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) throw new HttpError('BAD_REQUEST');
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new HttpError('BAD_REQUEST');
  }
  const result = schema.safeParse(value);
  if (!result.success) throw new HttpError('BAD_REQUEST');
  return result.data;
}
