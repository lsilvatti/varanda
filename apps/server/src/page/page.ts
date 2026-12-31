import { isDeepStrictEqual } from "node:util";
import { groupsOf, mapSecrets, type Page, type PageRequest, type Service } from "@varanda/contract";
import { RefusedError } from "../errors.ts";
import { addressOf } from "../integrations/address.ts";
import { isSameOrigin } from "../servers/address.ts";
import type { PageChange } from "./ports.ts";

/**
 * Refuses a Page edited from an outdated one, which would lose what changed since, and a stored
 * password for a server at another address, which would receive it. The stored key or login of an
 * Integration is forgotten instead, because the address of a Service changes for reasons of its own.
 */
export const replacePage =
  ({ before, after }: PageRequest): PageChange =>
  (current) => {
    if (!isDeepStrictEqual(current, before)) throw new RefusedError("page-changed");
    for (const { id, address, password } of serversOf(after)) {
      const known = serversOf(current).find((server) => server.id === id);
      const hasStoredPassword =
        known?.password.kind === "stored" && isSameOrigin(known.address, address);
      if (password.kind === "stored" && !hasStoredPassword)
        throw new RefusedError("invalid-request");
    }
    const services = new Map(servicesOf(current).map((service) => [service.id, service]));
    return {
      ...after,
      blocks: after.blocks.map((block) =>
        block.kind === "group"
          ? {
              ...block,
              services: block.services.map((service) =>
                withOwnSecrets(service, services.get(service.id)),
              ),
            }
          : block,
      ),
    };
  };

/** A key or login belongs to where it was given for: one address, and one Integration. */
function withOwnSecrets(service: Service, known: Service | undefined): Service {
  const { integration } = service;
  if (!integration) return service;
  const staysInPlace =
    known?.integration?.integrationId === integration.integrationId &&
    isSameOrigin(addressOf(known), addressOf(service));
  return {
    ...service,
    integration: mapSecrets(integration, (secret, name) => {
      if (secret.kind !== "stored") return secret;
      const { key, credentials } = known?.integration ?? {};
      const knownSecret = name === "key" ? key : credentials?.[name];
      if (knownSecret?.kind !== "stored") throw new RefusedError("invalid-request");
      return staysInPlace ? secret : { kind: "missing" };
    }),
  };
}

const servicesOf = (page: Page) => groupsOf(page).flatMap(({ services }) => services);

const serversOf = ({ blocks }: Page) => blocks.filter((block) => block.kind === "server");
