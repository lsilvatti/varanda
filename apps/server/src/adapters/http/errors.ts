import type { ErrorCode, ErrorResponse } from "@varanda/contract";
import type { ErrorRequestHandler, Response } from "express";
import type { z } from "zod";
import { RefusedError } from "../../errors.ts";

const statuses: Record<ErrorCode, number> = {
  "already-set-up": 409,
  "editing-locked": 403,
  "export-not-accepted": 400,
  "export-too-new": 400,
  "icons-unreachable": 502,
  "image-not-accepted": 400,
  "integration-file-not-accepted": 400,
  "integration-file-too-large": 413,
  "integration-file-too-new": 400,
  "integration-in-use": 409,
  "integration-not-accepted": 400,
  "integration-ready-made": 403,
  "integration-too-new": 400,
  "internal-error": 500,
  "invalid-request": 400,
  "network-not-private": 400,
  "not-found": 404,
  "not-logged-in": 401,
  "page-changed": 409,
  "theme-file-not-accepted": 400,
  "theme-file-too-large": 413,
  "theme-file-too-new": 400,
  "theme-in-use": 409,
  "too-many-attempts": 429,
  "weather-unreachable": 502,
  "wrong-password": 401,
  "wrong-setup-code": 403,
};

export function parseBody<Schema extends z.ZodType>(schema: Schema, body: unknown) {
  const result = schema.safeParse(body);
  if (!result.success) throw new RefusedError("invalid-request");
  return result.data;
}

export const handleError: ErrorRequestHandler = (error, request, response, next) => {
  if (response.headersSent) return next(error);
  if (error instanceof RefusedError) {
    request.log.info({ code: error.code }, "Request refused");
    if (error.retryAfterSeconds) response.set("Retry-After", String(error.retryAfterSeconds));
    return sendError(response, error.code, error.services);
  }
  // Express's body parser fails with 4xx errors that quote the body, so they are not logged.
  if (error.status >= 400 && error.status < 500) return sendError(response, "invalid-request");

  request.log.error({ err: error }, "Request failed");
  sendError(response, "internal-error");
};

function sendError(response: Response, error: ErrorCode, services?: string[]) {
  response
    .status(statuses[error])
    .json({ error, ...(services && { services }) } satisfies ErrorResponse);
}
