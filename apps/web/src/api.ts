import {
  accessSchema,
  appearanceSchema,
  type City,
  type CustomCode,
  type CustomIntegration,
  citiesSchema,
  type ErrorCode,
  type Export,
  errorResponseSchema,
  type Identity,
  type IntegrationDraftTestRequest,
  type IntegrationExampleTestRequest,
  type IntegrationFile,
  type IntegrationTestRequest,
  iconSearchSchema,
  imageTypes,
  importResultSchema,
  integrationDraftTestSchema,
  integrationPreviewSchema,
  integrationReportSchema,
  integrationSchema,
  integrationsSchema,
  integrationTestSchema,
  type Language,
  type LoginRequest,
  maximumImageBytes,
  type Page,
  type PageRequest,
  pageSchema,
  type ServerTestRequest,
  type Settings,
  type SetupRequest,
  serverReportSchema,
  serverTestSchema,
  settingsSchema,
  statusesSchema,
  storedIconSchema,
  storedImageSchema,
  type ThemeChoice,
  type ThemeFile,
  type ThemeRequest,
  visitorPageSchema,
  visitSchema,
  weatherSchema,
} from "@varanda/contract";
import { z } from "zod";

export class ApiError extends Error {
  readonly code: ErrorCode;
  readonly services: string[] | undefined;

  constructor(code: ErrorCode, services?: string[]) {
    super(code);
    this.code = code;
    this.services = services;
  }
}

type Method = "GET" | "POST" | "PUT" | "DELETE";

async function send<Schema extends z.ZodType>(
  method: Method,
  path: string,
  schema: Schema,
  body?: unknown,
) {
  return schema.parse(await (await request(method, path, body)).json());
}

async function request(method: Method, path: string, body?: unknown) {
  const response = await fetch(path, {
    method,
    ...(body !== undefined && {
      headers: { "Content-Type": body instanceof File ? body.type : "application/json" },
      body: body instanceof File ? body : JSON.stringify(body),
    }),
  });
  if (!response.ok) {
    const failure = errorResponseSchema.safeParse(await response.json().catch(() => undefined));
    throw new ApiError(
      failure.success ? failure.data.error : "internal-error",
      failure.success ? failure.data.services : undefined,
    );
  }
  return response;
}

export const fetchAccess = () => send("GET", "/api/access", accessSchema);
export const setUp = (body: SetupRequest) => send("POST", "/api/setup", accessSchema, body);
export const logIn = (body: LoginRequest) => send("POST", "/api/session", accessSchema, body);
export const logOut = () => send("DELETE", "/api/session", accessSchema);

/** The server decides which of the two it is. */
export const fetchPage = () =>
  send("GET", "/api/page", z.union([pageSchema, visitorPageSchema])) satisfies Promise<Page>;
export const savePage = (body: PageRequest) => send("PUT", "/api/page", pageSchema, body);

export const fetchStatuses = () => send("GET", "/api/statuses", statusesSchema);

export const fetchServerReport = (id: string) =>
  send("GET", `/api/servers/${id}/figures`, serverReportSchema);
export const testServer = (body: ServerTestRequest) =>
  send("POST", "/api/server-tests", serverTestSchema, body);

export const fetchIntegrationReport = (id: string) =>
  send("GET", `/api/services/${id}/figures`, integrationReportSchema);

export const fetchIntegrations = () => send("GET", "/api/integrations", integrationsSchema);
export const addIntegration = (body: CustomIntegration) =>
  send("POST", "/api/integrations", integrationSchema, body);
export const updateIntegration = (id: string, body: CustomIntegration) =>
  send("PUT", `/api/integrations/${id}`, integrationSchema, body);
export const duplicateIntegration = (id: string, name?: string) =>
  send("POST", `/api/integrations/${id}/duplicate`, integrationSchema, name ? { name } : {});
export const deleteIntegration = (id: string) =>
  send("DELETE", `/api/integrations/${id}`, z.object({}));
/** As a file, because it is only saved and never looked into. */
export const fetchIntegrationFile = async (id: string) =>
  (await request("GET", `/api/integrations/${id}/export`)).blob();
export const importIntegrationFile = (body: IntegrationFile) =>
  send("POST", "/api/integrations/import", integrationSchema, body);
export const testIntegration = (body: IntegrationTestRequest) =>
  send("POST", "/api/integration-tests", integrationTestSchema, body);
/** Of a definition still being written. The server keeps nothing of either. */
export const testIntegrationDraft = (body: IntegrationDraftTestRequest) =>
  send("POST", "/api/integration-draft-tests", integrationDraftTestSchema, body);
export const testIntegrationExample = (body: IntegrationExampleTestRequest) =>
  send("POST", "/api/integration-example-tests", integrationPreviewSchema, body);

export const fetchSettings = () => send("GET", "/api/settings", settingsSchema);
export const saveSettings = (body: Settings) => send("PUT", "/api/settings", settingsSchema, body);

export const fetchVisit = () => send("GET", "/api/visit", visitSchema);

/** As a file, because it is only saved and never looked into. */
export const fetchExport = async () => (await request("GET", "/api/export")).blob();
export const importExport = (body: Export) => send("POST", "/api/import", importResultSchema, body);

export const fetchAppearance = () => send("GET", "/api/appearance", appearanceSchema);
export const chooseTheme = (body: ThemeChoice) =>
  send("PUT", "/api/theme-choice", appearanceSchema, body);
export const addTheme = (body: ThemeRequest) => send("POST", "/api/themes", appearanceSchema, body);
export const updateTheme = (id: string, body: ThemeRequest) =>
  send("PUT", `/api/themes/${id}`, appearanceSchema, body);
export const deleteTheme = (id: string) => send("DELETE", `/api/themes/${id}`, appearanceSchema);
/** As a file, because it is only saved and never looked into. */
export const fetchThemeFile = async (id: string) =>
  (await request("GET", `/api/themes/${id}/export`)).blob();
export const importThemeFile = (body: ThemeFile) =>
  send("POST", "/api/themes/import", appearanceSchema, body);
export const saveIdentity = (body: Identity) =>
  send("PUT", "/api/identity", appearanceSchema, body);

export const saveCustomCss = (customCss: CustomCode[]) =>
  send("PUT", "/api/custom-css", appearanceSchema, { customCss });

export const searchIcons = (text: string) =>
  send("GET", `/api/icons?${new URLSearchParams({ search: text })}`, iconSearchSchema);
export const searchCities = (search: string, language: Language) =>
  send("GET", `/api/cities?${new URLSearchParams({ search, language })}`, citiesSchema);
export const fetchWeather = ({ latitude, longitude }: City) =>
  send("GET", `/api/weather?latitude=${latitude}&longitude=${longitude}`, weatherSchema);
export const storeIcon = (name: string) => send("POST", "/api/icons", storedIconSchema, { name });

/** Answers with the identifier of the stored image. */
export async function uploadImage(file: File) {
  // The server refuses other types before it looks for an image, so its answer would not say why.
  const isAccepted = imageTypes.some((type) => type === file.type);
  if (!isAccepted || file.size > maximumImageBytes) throw new ApiError("image-not-accepted");
  return (await send("POST", "/api/images", storedImageSchema, file)).id;
}
