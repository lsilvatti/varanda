import {
  accessSchema,
  type ErrorCode,
  errorResponseSchema,
  type LoginRequest,
  type SetupRequest,
} from "@varanda/contract";
import type { z } from "zod";

export class ApiError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode) {
    super(code);
    this.code = code;
  }
}

async function send<Schema extends z.ZodType>(
  method: "GET" | "POST" | "DELETE",
  path: string,
  schema: Schema,
  body?: unknown,
) {
  const response = await fetch(path, {
    method,
    ...(body !== undefined && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
  if (!response.ok) {
    const failure = errorResponseSchema.safeParse(await response.json().catch(() => undefined));
    throw new ApiError(failure.success ? failure.data.error : "internal-error");
  }
  return schema.parse(await response.json());
}

export const fetchAccess = () => send("GET", "/api/access", accessSchema);
export const setUp = (body: SetupRequest) => send("POST", "/api/setup", accessSchema, body);
export const logIn = (body: LoginRequest) => send("POST", "/api/session", accessSchema, body);
export const logOut = () => send("DELETE", "/api/session", accessSchema);
