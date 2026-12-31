import type {
  CredentialName,
  IntegrationDefinition,
  IntegrationFailure,
  Integrations,
  IntegrationTest,
  Page,
  ServiceIntegration,
  SessionLogin,
  StoredIntegration,
} from "@varanda/contract";
import type { Expressions } from "./results.ts";

/** Larger ones are refused. Whoever fetches one can stop there. */
export const maximumAnswerBytes = 10_000_000;

/** What each route answered, by its name and still as text, because reading JSON takes time. */
export type Answers = Record<string, string>;

type KeyPlacement<Kind> = Extract<IntegrationDefinition["key"], { kind: Kind }>;

/** The key together with where it goes, so that it is never sent without knowing. */
export type SentKey =
  | (KeyPlacement<"header"> & { text: string })
  | (KeyPlacement<"query"> & { text: string })
  | KeyPlacement<"none">
  /** The token is null when the program let anybody in, as one without a password does. */
  | (KeyPlacement<"session"> & { token: string | null });

export type Question = {
  /** Of the Service. Nothing outside of it is asked. */
  address: string;
  acceptsInvalidCertificate: boolean;
  routes: IntegrationDefinition["routes"];
  extraFields: Record<string, string>;
  key: SentKey;
};

export type FetchResult =
  | { isSuccessful: true; answers: Answers }
  | {
      isSuccessful: false;
      reason: IntegrationFailure;
      /** Whether the program says the same of a token it does not know and of its own trouble. */
      canBeRefusal?: boolean;
    };

/**
 * Gets the answers of all routes or of none, because those of different moments do not fit
 * together. Never rejects: whatever goes wrong while asking is one of the reasons.
 */
export type FetchAnswers = (question: Question) => Promise<FetchResult>;

export type LogInRequest = {
  login: SessionLogin;
  /** Of the Service. The credentials go nowhere else. */
  address: string;
  acceptsInvalidCertificate: boolean;
  /** All that the login asks for, and nothing else. */
  credentials: Partial<Record<CredentialName, string>>;
};

export type LogInResult =
  | { isSuccessful: true; token: string | null }
  | { isSuccessful: false; reason: IntegrationFailure };

/** Never rejects, as with the answers. A refused login is "wrong-key". */
export type LogIn = (request: LogInRequest) => Promise<LogInResult>;

/** Ends a session where the program keeps one open. Never rejects: it ends by itself later. */
export type LogOut = (
  session: Omit<LogInRequest, "credentials"> & { token: string | null },
) => Promise<void>;

/**
 * Never gets the key or the extra fields, so that no expression can show them. Whatever is wrong
 * with the answers or with an expression is one of the reasons, and it rejects only when it could
 * not work at all.
 */
export type ReadAnswers = (answers: Answers, expressions: Expressions) => Promise<IntegrationTest>;

/** What one Service said is not about it anymore once any of these changes. */
export type IntegrationTarget = {
  integrationId: string;
  definition: IntegrationDefinition;
  address: string;
  acceptsInvalidCertificate: boolean;
  /** Null when there is none, and also when it has to be typed again. */
  key: string | null;
  /** Without those there are none of, or that have to be typed again. */
  credentials: Partial<Record<CredentialName, string>>;
  extraFields: Record<string, string>;
};

export type IntegratedService = Pick<ServiceIntegration, "hiddenFigures" | "hidesList"> & {
  target: IntegrationTarget;
};

export interface IntegrationStore {
  /** Undefined also when the Service has no Integration. */
  findService(serviceId: string): Promise<IntegratedService | undefined>;
  /** In the order in which they are offered: the ready-made ones, and then the others. */
  list(): Promise<Integrations["integrations"]>;
  findDefinition(integrationId: string): Promise<IntegrationDefinition | undefined>;
}

/** The Page goes along, because what a Service has depends on the definition it uses. */
export type CustomIntegrationsState = {
  /** In the order in which they were added. */
  integrations: StoredIntegration[];
  page: Page;
};

export type CustomIntegrationsChange = (state: CustomIntegrationsState) => CustomIntegrationsState;

export interface CustomIntegrationStore {
  /** In the order in which they were added. */
  read(): Promise<StoredIntegration[]>;
  /**
   * Applies a change and saves the result. Must be atomic: neither the Integrations nor the Page
   * may change in between, and nothing is saved when the change throws.
   */
  update(change: CustomIntegrationsChange): Promise<void>;
}
