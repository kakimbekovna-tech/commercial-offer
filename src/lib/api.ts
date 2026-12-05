import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthError } from "@/lib/auth";

export type ApiOk<T> = { ok: true; data: T };
export type ApiErr = { ok: false; error: string; details?: unknown };

export function jsonOk<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ ok: true, data } satisfies ApiOk<T>, {
    status: 200,
    ...init,
  });
}

export function jsonCreated<T>(data: T) {
  return NextResponse.json({ ok: true, data } satisfies ApiOk<T>, {
    status: 201,
  });
}

export function jsonError(
  error: string,
  status = 400,
  details?: unknown
) {
  const body: ApiErr = details
    ? { ok: false, error, details }
    : { ok: false, error };
  return NextResponse.json(body, { status });
}

export class BadRequestError extends Error {
  status = 400;
  details?: unknown;
  constructor(message: string, details?: unknown) {
    super(message);
    this.name = "BadRequestError";
    this.details = details;
  }
}

export class NotFoundError extends Error {
  status = 404;
  constructor(message: string) {
    super(message);
    this.name = "NotFoundError";
  }
}

export class TooManyRequestsError extends Error {
  status = 429;
  retryAfterSec: number;
  constructor(message = "Слишком много запросов. Попробуйте позже.", retryAfterSec = 60) {
    super(message);
    this.name = "TooManyRequestsError";
    this.retryAfterSec = retryAfterSec;
  }
}

export function handleRouteError(err: unknown) {
  if (err instanceof AuthError) {
    return jsonError(err.message, err.status);
  }
  if (err instanceof BadRequestError) {
    return jsonError(err.message, err.status, err.details);
  }
  if (err instanceof NotFoundError) {
    return jsonError(err.message, err.status);
  }
  if (err instanceof TooManyRequestsError) {
    return NextResponse.json(
      { ok: false, error: err.message } satisfies ApiErr,
      {
        status: 429,
        headers: { "Retry-After": String(err.retryAfterSec) },
      }
    );
  }
  if (err instanceof ZodError) {
    return jsonError("Ошибка валидации", 400, err.flatten());
  }
  console.error("[api]", err);
  return jsonError("Внутренняя ошибка сервера", 500);
}

export async function parseJsonBody<T>(
  request: Request,
  schema: { parse: (data: unknown) => T }
): Promise<T> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new BadRequestError("Тело запроса должно быть JSON");
  }
  return schema.parse(raw);
}
