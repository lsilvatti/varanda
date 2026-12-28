import type { ErrorCode, ErrorResponse } from "@varanda/contract";
import type { ErrorRequestHandler, Response } from "express";
import type { z } from "zod";

/** Thrown to answer a request with an error the client is meant to understand. */
export class RequestError extends Error {
  readonly status: number;
  readonly code: ErrorCode;

  constructor(status: number, code: ErrorCode) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

export function parseBody<Schema extends z.ZodType>(schema: Schema, body: unknown) {
  const result = schema.safeParse(body);
  if (!result.success) throw new RequestError(400, "invalid-request");
  return result.data;
}

export const handleError: ErrorRequestHandler = (error, request, response, next) => {
  if (response.headersSent) return next(error);
  if (error instanceof RequestError) return sendError(response, error.status, error.code);
  // Express's body parser fails with 4xx errors that quote the body, so they are not logged.
  if (error.status >= 400 && error.status < 500) {
    return sendError(response, error.status, "invalid-request");
  }
  request.log.error({ err: error }, "Request failed");
  sendError(response, 500, "internal-error");
};

function sendError(response: Response, status: number, error: ErrorCode) {
  response.status(status).json({ error } satisfies ErrorResponse);
}
