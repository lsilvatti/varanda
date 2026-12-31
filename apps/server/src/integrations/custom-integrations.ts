import { randomUUID } from "node:crypto";
import {
  type CustomIntegration,
  groupsOf,
  type Integration,
  type IntegrationFile,
  mapSecrets,
  type Page,
  parseCustomIntegration,
  parseIntegrationFile,
  type ServiceIntegration,
  type StoredIntegration,
} from "@varanda/contract";
import { RefusedError } from "../errors.ts";
import { sendsKeyAlike } from "./integrations.ts";
import type { CustomIntegrationStore, CustomIntegrationsState } from "./ports.ts";
import { findReadyMadeIntegration, readyMadeIntegrations } from "./ready-made.ts";

type Dependencies = { customIntegrationStore: CustomIntegrationStore };

export type CustomIntegrations = ReturnType<typeof createCustomIntegrations>;

/** The Integrations of the Administrator. The ready-made ones can only be copied. */
export function createCustomIntegrations({ customIntegrationStore }: Dependencies) {
  /** Adds the one that is made from what there is. */
  async function add(make: (state: CustomIntegrationsState) => CustomIntegration) {
    const id = randomUUID();
    let definition: CustomIntegration | undefined;
    await customIntegrationStore.update((state) => {
      definition = make(state);
      return { ...state, integrations: [...state.integrations, { id, definition }] };
    });
    // The store applies the change before it answers.
    return answerWith({ id, definition: definition as CustomIntegration });
  }

  return {
    async create(body: unknown): Promise<Integration> {
      const definition = parseDefinition(body);
      return add(() => definition);
    },

    /** Where it came from does not change with what it says. */
    async edit(id: string, body: unknown): Promise<Integration> {
      refuseReadyMade(id);
      const values = parseDefinition(body);
      let edited: StoredIntegration | undefined;
      await customIntegrationStore.update(({ integrations, page }) => {
        const known = findIn(integrations, id);
        const changed = { id, definition: { ...values, origin: known.definition.origin } };
        edited = changed;
        return {
          integrations: integrations.map((other) => (other.id === id ? changed : other)),
          page: withDefinition(page, known, changed.definition),
        };
      });
      return answerWith(edited as StoredIntegration);
    },

    /** Only for one of the Administrator's own. A ready-made one is duplicated first. */
    async exportFile(id: string): Promise<IntegrationFile> {
      refuseReadyMade(id);
      const { definition } = findIn(await customIntegrationStore.read(), id);
      const { origin: _origin, ...file } = definition;
      return file;
    },

    /** Always adds one, so that a file from someone else replaces nothing. Nothing is asked. */
    async importFile(file: unknown): Promise<Integration> {
      const parsed = parseIntegrationFile(file);
      if ("refusal" in parsed) throw new RefusedError(parsed.refusal);
      const { content } = parsed;
      return add(({ integrations }) => ({
        ...content,
        name: distinctName(content.name, content.name, namesInUse(integrations)),
        origin: "imported",
      }));
    },

    async duplicate(id: string, name?: string): Promise<Integration> {
      return add(({ integrations }) => {
        const source = findReadyMadeIntegration(id) ?? findIn(integrations, id);
        const names = namesInUse(integrations);
        return copyOf(source.definition, distinctName(source.definition.name, name, names));
      });
    },

    /** Refuses one in use, so that no Service loses its figures by surprise. */
    async remove(id: string): Promise<void> {
      refuseReadyMade(id);
      await customIntegrationStore.update(({ integrations, page }) => {
        findIn(integrations, id);
        const services = groupsOf(page)
          .flatMap(({ services }) => services)
          .filter(({ integration }) => integration?.integrationId === id)
          .map(({ name }) => name);
        if (services.length > 0) throw new RefusedError("integration-in-use", { services });
        return { integrations: integrations.filter((other) => other.id !== id), page };
      });
    },
  };
}

const answerWith = (integration: StoredIntegration): Integration => ({
  ...integration,
  testedVersion: null,
});

function parseDefinition(body: unknown) {
  const parsed = parseCustomIntegration(body);
  if ("refusal" in parsed) throw new RefusedError(parsed.refusal);
  return parsed.content;
}

function refuseReadyMade(id: string) {
  if (findReadyMadeIntegration(id)) throw new RefusedError("integration-ready-made");
}

function findIn(integrations: StoredIntegration[], id: string) {
  const found = integrations.find((integration) => integration.id === id);
  if (!found) throw new RefusedError("not-found");
  return found;
}

/**
 * The copy of one that came from someone else came from there too. A login with a session does not
 * go along, because it is code that only a ready-made one can name. See ADR 0009.
 */
function copyOf(source: Integration["definition"], name: string): CustomIntegration {
  if (source.origin !== "builtin") return { ...source, name };
  const { key } = source;
  return {
    ...source,
    name,
    origin: "created",
    key: key.kind === "session" ? { kind: "none" } : key,
  };
}

const namesInUse = (integrations: StoredIntegration[]) =>
  [...readyMadeIntegrations, ...integrations].map(({ definition }) => definition.name);

const maximumNameLength = 100;

/** The name that is wanted, or that of the source with "copy", numbered when it is taken. */
function distinctName(source: string, wanted: string | undefined, taken: string[]) {
  const used = new Set(taken.map((name) => name.toLowerCase()));
  const [base, ending] = wanted === undefined ? [source, " copy"] : [wanted, ""];
  for (let number = 1; ; number++) {
    const suffix = number === 1 ? ending : `${ending} ${number}`;
    const name = base.slice(0, maximumNameLength - suffix.length).trimEnd() + suffix;
    if (!used.has(name.toLowerCase())) return name;
  }
}

/** What the Services that use it keep, once it has another definition. */
function withDefinition(page: Page, known: StoredIntegration, definition: CustomIntegration): Page {
  const change = (integration: ServiceIntegration): ServiceIntegration => ({
    ...(sendsKeyAlike(known.definition, definition)
      ? integration
      : withoutStoredKey(integration, definition)),
    // One left behind would still count against how many there can be.
    extraFields: Object.fromEntries(
      Object.entries(integration.extraFields).filter(([name]) =>
        definition.extraFields.some((field) => field.name === name),
      ),
    ),
  });
  return {
    ...page,
    blocks: page.blocks.map((block) =>
      block.kind === "group"
        ? {
            ...block,
            services: block.services.map((service) =>
              service.integration?.integrationId === known.id
                ? { ...service, integration: change(service.integration) }
                : service,
            ),
          }
        : block,
    ),
  };
}

/** It was given for other routes, or to be sent in another way. Asked for again only if needed. */
const withoutStoredKey = (integration: ServiceIntegration, { key }: CustomIntegration) =>
  mapSecrets(integration, (secret, name) =>
    secret.kind === "none" || name !== "key" || key.kind === "none"
      ? { kind: "none" }
      : { kind: "missing" },
  );
