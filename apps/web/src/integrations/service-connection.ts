import {
  type IntegrationDefinition,
  mapSecrets,
  type Service,
  type ServiceIntegration,
  sessionLogins,
} from "@varanda/contract";
import { originOf } from "../servers/server-changes.ts";

/** Where the figures are asked for: the Check Address when there is one, otherwise the link. */
export const askedAddressOf = ({ url, checkAddress }: Pick<Service, "url" | "checkAddress">) =>
  checkAddress?.trim() || url.trim();

type Secret = ServiceIntegration["key"];

/**
 * With the key and login as the server would take them. A stored one belongs to one origin and one
 * Integration, so anywhere else it counts as missing. The draft keeps it, so that going back brings
 * it back.
 */
export function integrationToSend(
  service: Service,
  integration: ServiceIntegration,
  saved: Service | undefined,
): ServiceIntegration {
  const stays =
    saved?.integration?.integrationId === integration.integrationId &&
    originOf(askedAddressOf(saved)) === originOf(askedAddressOf(service));
  return mapSecrets(integration, (secret) =>
    secret.kind === "stored" && !stays ? { kind: "missing" } : secret,
  );
}

/** What a Service has after choosing an Integration: what was saved for it, or a blank one. */
export function chosenIntegration(
  { integration }: Service,
  saved: Service | undefined,
  integrationId: string,
  definition: IntegrationDefinition,
): ServiceIntegration {
  if (saved?.integration?.integrationId === integrationId) return saved.integration;
  // What is stored stays in the draft, so that its field can say why it is not used.
  const isStored = (secret: Secret | undefined) => secret?.kind === "stored";
  const { key } = definition;
  const takesKey = key.kind === "header" || key.kind === "query";
  const names = key.kind === "session" ? sessionLogins[key.login] : [];
  return {
    integrationId,
    key: { kind: takesKey && isStored(integration?.key) ? "stored" : "none" },
    credentials: Object.fromEntries(
      names
        .filter((name) => isStored(integration?.credentials[name]))
        .map((name) => [name, { kind: "stored" }]),
    ),
    extraFields: {},
    hiddenFigures: [],
    hidesList: false,
  };
}

type Connection = Pick<Service, "url" | "checkAddress" | "acceptsInvalidCertificate"> & {
  integration: Pick<
    ServiceIntegration,
    "integrationId" | "key" | "credentials" | "extraFields"
  > | null;
};

/** What decides which answer comes back. */
const connectionOf = (service: Connection) =>
  service.integration &&
  JSON.stringify([
    service.integration.integrationId,
    askedAddressOf(service),
    service.acceptsInvalidCertificate,
    service.integration.key,
    Object.entries(service.integration.credentials).sort(),
    Object.entries(service.integration.extraFields).sort(),
  ]);

/** Whether Varanda has this Service with this connection, and so can ask it for its figures. */
export const isSavedConnection = (service: Connection, saved: Service | undefined) =>
  saved !== undefined && connectionOf(saved) === connectionOf(service);
