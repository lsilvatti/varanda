import { eq } from "drizzle-orm";
import { addressOf } from "../../integrations/address.ts";
import type { IntegrationStore } from "../../integrations/ports.ts";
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
      const { integrationId, key, extraFields, hiddenFigures, hidesList } = row.service_integration;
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
