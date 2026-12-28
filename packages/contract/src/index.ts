import { z } from "zod";

export const minimumPasswordLength = 12;

export const newPasswordSchema = z.string().min(minimumPasswordLength).max(128);

export const accessSchema = z.object({
  /** "needs-setup" until the Administrator password has been created. */
  state: z.enum(["needs-setup", "logged-out", "administrator"]),
});

export const setupRequestSchema = z.object({
  setupCode: z.string().min(1).max(64),
  password: newPasswordSchema,
});

export const loginRequestSchema = z.object({
  password: z.string().min(1).max(128),
});

export const errorResponseSchema = z.object({
  error: z.enum([
    "already-set-up",
    "internal-error",
    "invalid-request",
    "not-found",
    "not-logged-in",
    "too-many-attempts",
    "wrong-password",
    "wrong-setup-code",
  ]),
});

export type Access = z.infer<typeof accessSchema>;
export type SetupRequest = z.infer<typeof setupRequestSchema>;
export type LoginRequest = z.infer<typeof loginRequestSchema>;
export type ErrorResponse = z.infer<typeof errorResponseSchema>;
export type ErrorCode = ErrorResponse["error"];
