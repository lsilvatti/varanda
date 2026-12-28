import {
  accessSchema,
  appearanceSchema,
  type CustomCode,
  type ErrorCode,
  errorResponseSchema,
  type GroupRequest,
  type Identity,
  type LoginRequest,
  maximumImageBytes,
  type NewGroupRequest,
  type PageOrder,
  pageSchema,
  type ServiceRequest,
  type Settings,
  type SetupRequest,
  settingsSchema,
  statusesSchema,
  storedImageSchema,
  type ThemeChoice,
  type ThemeRequest,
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
  method: "GET" | "POST" | "PUT" | "DELETE",
  path: string,
  schema: Schema,
  body?: unknown,
) {
  const response = await fetch(path, {
    method,
    ...(body !== undefined && {
      headers: { "Content-Type": body instanceof File ? body.type : "application/json" },
      body: body instanceof File ? body : JSON.stringify(body),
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

export const fetchPage = () => send("GET", "/api/page", pageSchema);
export const arrangePage = (body: PageOrder) => send("PUT", "/api/page/order", pageSchema, body);

export const addGroup = (body: NewGroupRequest) => send("POST", "/api/groups", pageSchema, body);
export const updateGroup = (id: string, body: GroupRequest) =>
  send("PUT", `/api/groups/${id}`, pageSchema, body);
export const deleteGroup = (id: string) => send("DELETE", `/api/groups/${id}`, pageSchema);

export const addService = (body: ServiceRequest) => send("POST", "/api/services", pageSchema, body);
export const updateService = (id: string, body: ServiceRequest) =>
  send("PUT", `/api/services/${id}`, pageSchema, body);
export const deleteService = (id: string) => send("DELETE", `/api/services/${id}`, pageSchema);

export const fetchStatuses = () => send("GET", "/api/statuses", statusesSchema);

export const fetchSettings = () => send("GET", "/api/settings", settingsSchema);
export const saveSettings = (body: Settings) => send("PUT", "/api/settings", settingsSchema, body);

export const fetchAppearance = () => send("GET", "/api/appearance", appearanceSchema);
export const chooseTheme = (body: ThemeChoice) =>
  send("PUT", "/api/theme-choice", appearanceSchema, body);
export const addTheme = (body: ThemeRequest) => send("POST", "/api/themes", appearanceSchema, body);
export const updateTheme = (id: string, body: ThemeRequest) =>
  send("PUT", `/api/themes/${id}`, appearanceSchema, body);
export const deleteTheme = (id: string) => send("DELETE", `/api/themes/${id}`, appearanceSchema);
export const saveIdentity = (body: Identity) =>
  send("PUT", "/api/identity", appearanceSchema, body);

export const saveCustomCss = (customCss: CustomCode[]) =>
  send("PUT", "/api/custom-css", appearanceSchema, { customCss });

/** Answers with the identifier of the stored image. */
export async function uploadImage(file: File) {
  if (file.size > maximumImageBytes) throw new ApiError("image-not-accepted");
  return (await send("POST", "/api/images", storedImageSchema, file)).id;
}
