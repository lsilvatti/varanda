import {
  type Export,
  exportFormat,
  type ImportResult,
  mapSecrets,
  type Page,
  parseExport,
  type Server,
  type Service,
} from "@varanda/contract";
import type { Clock } from "../clock.ts";
import { RefusedError } from "../errors.ts";
import { requirePrivateNetworks } from "../network/visits.ts";
import { defaultSettings } from "../settings/settings.ts";
import type { ConfigurationStore } from "./ports.ts";

type Dependencies = { configurationStore: ConfigurationStore; clock: Clock };

export type Configurations = ReturnType<typeof createConfigurations>;

export const createConfigurations = ({ configurationStore, clock }: Dependencies) => ({
  async createExport(): Promise<Export> {
    const { page, settings, appearance, integrations, images } = await configurationStore.read();
    return {
      format: exportFormat,
      exportedAt: clock().toISOString(),
      page: withoutSecrets(page),
      settings: settings ?? defaultSettings,
      appearance,
      integrations,
      images: images.map(({ id, type, content }) => ({
        id,
        type,
        content: Buffer.from(content).toString("base64"),
      })),
    };
  },

  async importFile(file: unknown): Promise<ImportResult> {
    const parsed = parseExport(file);
    if ("refusal" in parsed) throw new RefusedError(parsed.refusal);
    const { page, settings, appearance, integrations, images } = parsed.content;
    requirePrivateNetworks(settings);
    await configurationStore.replace({
      // Keeping a stored one would send it to whatever address the file has for that Server or Service.
      page: withoutSecrets(page),
      settings,
      appearance,
      integrations,
      images: images.map((image) => ({ ...image, content: Buffer.from(image.content, "base64") })),
    });
    return { integrations: integrations.length };
  },
});

type Secret = Server["password"];

/** Says that there was one, so that it is asked for again. */
const withoutText = (secret: Secret): Secret =>
  secret.kind === "none" ? secret : { kind: "missing" };

const withoutSecrets = (page: Page): Page => ({
  ...page,
  blocks: page.blocks.map((block) =>
    block.kind === "server"
      ? { ...block, password: withoutText(block.password) }
      : { ...block, services: block.services.map(withoutSecretsOf) },
  ),
});

const withoutSecretsOf = (service: Service): Service => ({
  ...service,
  integration: service.integration && mapSecrets(service.integration, withoutText),
});
