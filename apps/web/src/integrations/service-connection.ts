import type { IntegrationDefinition, Service, ServiceIntegration } from "@varanda/contract";
import { originOf } from "../servers/server-changes.ts";

/** Where the figures are asked for: the Check Address when there is one, otherwise the link. */
export const askedAddressOf = ({ url, checkAddress }: Pick<Service, "url" | "checkAddress">) =>
  checkAddress?.trim() || url.trim();

/**
 * The key as the server would take it. A stored one belongs to one origin and one Integration, so
 * anywhere else it counts as missing. The draft keeps it, so that going back brings it back.
 */
export function keyToSend(
  service: Service,
  integration: ServiceIntegration,
  saved: Service | undefined,
): ServiceIntegration["key"] {
  if (integration.key.kind !== "stored") return integration.key;
  const stays =
    saved?.integration?.integrationId === integration.integrationId &&
    originOf(askedAddressOf(saved)) === originOf(askedAddressOf(service));
  return stays ? integration.key : { kind: "missing" };
}

/** What a Service has after choosing an Integration: what was saved for it, or a blank one. */
export function chosenIntegration(
  { integration }: Service,
  saved: Service | undefined,
  integrationId: string,
  definition: IntegrationDefinition,
): ServiceIntegration {
  if (saved?.integration?.integrationId === integrationId) return saved.integration;
  // A stored key stays in the draft, so that its field can say why it is not used.
  const keepsKey = definition.key.kind !== "none" && integration?.key.kind === "stored";
  return {
    integrationId,
    key: keepsKey ? { kind: "stored" } : { kind: "none" },
    extraFields: {},
    hiddenFigures: [],
    hidesList: false,
  };
}

type Connection = Pick<Service, "url" | "checkAddress" | "acceptsInvalidCertificate"> & {
  integration: Pick<ServiceIntegration, "integrationId" | "key" | "extraFields"> | null;
};

/** What decides which answer comes back. */
const connectionOf = (service: Connection) =>
  service.integration &&
  JSON.stringify([
    service.integration.integrationId,
    askedAddressOf(service),
    service.acceptsInvalidCertificate,
    service.integration.key,
    Object.entries(service.integration.extraFields).sort(),
  ]);

/** Whether Varanda has this Service with this connection, and so can ask it for its figures. */
export const isSavedConnection = (service: Connection, saved: Service | undefined) =>
  saved !== undefined && connectionOf(saved) === connectionOf(service);
