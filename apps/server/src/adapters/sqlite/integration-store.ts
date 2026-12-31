import { credentialNames } from "@varanda/contract";
import { eq } from "drizzle-orm";
import { addressOf } from "../../integrations/address.ts";
import type { IntegrationStore, IntegrationTarget } from "../../integrations/ports.ts";
import { findReadyMadeIntegration, readyMadeIntegrations } from "../../integrations/ready-made.ts";
import type { AppDatabase } from "./open-database.ts";
import { service, serviceIntegration } from "./schema.ts";

/** What a Service chose is in the database, and the ready-made definitions come with Varanda. */
export function createIntegrationStore(database: AppDatabase): IntegrationStore {
  return {
    async findService(serviceId) {
      const row = database
        .select()
        .from(serviceIntegration)
        .innerJoin(service, eq(service.id, serviceIntegration.serviceId))
        .where(eq(serviceIntegration.serviceId, serviceId))
        .get();
      if (!row) return undefined;
      const { integrationId, key, credentials, extraFields, hiddenFigures, hidesList } =
        row.service_integration;
      const definition = findReadyMadeIntegration(integrationId)?.definition;
      if (!definition) return undefined;
      const { url, checkAddress, acceptsInvalidCertificate } = row.service;
      return {
        target: {
          integrationId,
          definition,
          address: addressOf({ url, checkAddress }),
          acceptsInvalidCertificate,
          key,
          credentials: withoutMissing(credentials),
          extraFields,
        },
        hiddenFigures,
        hidesList,
      };
    },
    async findDefinition(integrationId) {
      return findReadyMadeIntegration(integrationId)?.definition;
    },
    async list() {
      return [...readyMadeIntegrations];
    },
  };
}

type Row = typeof serviceIntegration.$inferSelect;

function withoutMissing(credentials: Row["credentials"]): IntegrationTarget["credentials"] {
  const present: IntegrationTarget["credentials"] = {};
  for (const name of credentialNames) {
    const text = credentials[name];
    if (text) present[name] = text;
  }
  return present;
}
