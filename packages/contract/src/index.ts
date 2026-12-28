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

const idSchema = z.uuid();
const nameSchema = z.string().trim().min(1).max(100);

/** Limited to web addresses, because a "javascript:" link would run code when clicked. */
const webAddressSchema = z.url({ protocol: /^https?$/ }).max(2048);

export const serviceSchema = z.object({
  id: idSchema,
  name: nameSchema,
  url: webAddressSchema,
  isChecked: z.boolean(),
  /** Where Checks go when that differs from the link. */
  checkAddress: webAddressSchema.nullable(),
  acceptsInvalidCertificate: z.boolean(),
});

export const groupSchema = z.object({
  id: idSchema,
  name: nameSchema,
  services: z.array(serviceSchema),
});

/** Groups and Services come in the order they are shown. */
export const pageSchema = z.object({ groups: z.array(groupSchema) });

export const groupRequestSchema = groupSchema.pick({ name: true });

export const serviceRequestSchema = serviceSchema.omit({ id: true }).extend({ groupId: idSchema });

/** The whole arrangement: every Group and Service must appear exactly once. */
export const pageOrderSchema = z.object({
  groups: z.array(z.object({ id: idSchema, services: z.array(idSchema) })),
});

/** Has one entry for each Service that is checked. */
export const statusesSchema = z.object({
  statuses: z.array(
    z.object({
      serviceId: idSchema,
      state: z.enum(["online", "offline", "unknown"]),
      /** When the current state began. */
      since: z.iso.datetime().nullable(),
      latencyInMilliseconds: z.number().nullable(),
    }),
  ),
});

export const searchEngineSchema = z.enum(["google", "duckduckgo", "bing", "brave", "startpage"]);

export const settingsSchema = z.object({
  checkIntervalInSeconds: z.int().min(10).max(3600),
  /** Where the search box goes when no Service matches. */
  searchEngine: searchEngineSchema,
});

export const errorResponseSchema = z.object({
  error: z.enum([
    "already-set-up",
    "group-not-empty",
    "internal-error",
    "invalid-request",
    "not-found",
    "not-logged-in",
    "page-changed",
    "too-many-attempts",
    "wrong-password",
    "wrong-setup-code",
  ]),
});

export type Access = z.infer<typeof accessSchema>;
export type SetupRequest = z.infer<typeof setupRequestSchema>;
export type LoginRequest = z.infer<typeof loginRequestSchema>;
export type Service = z.infer<typeof serviceSchema>;
export type Group = z.infer<typeof groupSchema>;
export type Page = z.infer<typeof pageSchema>;
export type GroupRequest = z.infer<typeof groupRequestSchema>;
export type ServiceRequest = z.infer<typeof serviceRequestSchema>;
export type PageOrder = z.infer<typeof pageOrderSchema>;
export type Statuses = z.infer<typeof statusesSchema>;
export type Status = Statuses["statuses"][number];
export type SearchEngine = z.infer<typeof searchEngineSchema>;
export type Settings = z.infer<typeof settingsSchema>;
export type ErrorResponse = z.infer<typeof errorResponseSchema>;
export type ErrorCode = ErrorResponse["error"];
