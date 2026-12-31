import {
  credentialNames,
  type Group,
  groupsOf,
  type Page,
  type Server,
  type Service,
  type ServiceIntegration,
} from "@varanda/contract";
import { asc, eq, notInArray } from "drizzle-orm";
import type { PageStore } from "../../page/ports.ts";
import { completeHeader } from "./complete-header.ts";
import { deletingReplacedImages } from "./image-store.ts";
import type { AppDatabase, Transaction } from "./open-database.ts";
import { group, page, server, service, serviceIntegration } from "./schema.ts";

export function createPageStore(database: AppDatabase): PageStore {
  return {
    async read() {
      return database.transaction(readPage);
    },
    async update(change) {
      return database.transaction(
        (transaction) => {
          const changed = change(readPage(transaction));
          deletingReplacedImages(transaction, () => writePage(transaction, changed));
          return readPage(transaction);
        },
        { behavior: "immediate" },
      );
    },
  };
}

export function readPage(transaction: Transaction): Page {
  const groups = transaction.select().from(group).all();
  const services = transaction.select().from(service).orderBy(asc(service.position)).all();
  const integrations = new Map(
    transaction
      .select()
      .from(serviceIntegration)
      .all()
      .map(({ serviceId, ...integration }) => [serviceId, integration]),
  );
  const servers = transaction.select().from(server).all();
  const whole = transaction.select().from(page).get();
  const blocks = [
    ...groups.map(({ position, ...group }) => ({
      position,
      block: {
        kind: "group" as const,
        ...group,
        services: services
          .filter(({ groupId }) => groupId === group.id)
          .map((service) => toService(service, integrations.get(service.id))),
      },
    })),
    ...servers.map(({ position, password, isPasswordMissing, ...server }) => ({
      position,
      block: {
        kind: "server" as const,
        ...server,
        password: toSecret(password, isPasswordMissing),
      },
    })),
  ];
  return {
    width: whole?.width ?? "normal",
    header: completeHeader(whole?.header),
    blocks: blocks.sort((a, b) => a.position - b.position).map(({ block }) => block),
  };
}

type IntegrationRow = Omit<typeof serviceIntegration.$inferSelect, "serviceId">;
type Secret = Server["password"];

/** What the browser may know about a password or a key. */
function toSecret(text: string | null, isMissing: boolean): Secret {
  if (text !== null) return { kind: "stored" };
  return { kind: isMissing ? "missing" : "none" };
}

/** Undefined when a stored one stays as it is, because it is not in the Page. */
const changedSecret = (secret: Secret) =>
  secret.kind === "stored"
    ? undefined
    : { text: secret.kind === "typed" ? secret.text : null, isMissing: secret.kind === "missing" };

function toService(
  row: typeof service.$inferSelect,
  integration: IntegrationRow | undefined,
): Service {
  const { groupId: _groupId, position: _position, ...values } = row;
  const { iconImageId: imageId, iconOnDarkImageId: onDarkImageId, ...details } = values;
  return {
    ...details,
    icon: imageId === null ? null : { imageId, onDarkImageId },
    integration: integration ? toIntegration(integration) : null,
  };
}

function toIntegration(row: IntegrationRow): ServiceIntegration {
  const { key, isKeyMissing, credentials, ...details } = row;
  return {
    ...details,
    key: toSecret(key, isKeyMissing),
    credentials: Object.fromEntries(
      Object.entries(credentials).map(([name, text]) => [name, toSecret(text, true)]),
    ),
  };
}

/** Updates rows instead of recreating them, so data that refers to a Service survives an edit. */
export function writePage(transaction: Transaction, changed: Page) {
  const { width, header } = changed;
  const groups = groupsOf(changed);
  transaction
    .insert(page)
    .values({ width, header })
    .onConflictDoUpdate({ target: page.id, set: { width, header } })
    .run();
  for (const [position, block] of changed.blocks.entries()) {
    if (block.kind === "group") writeGroup(transaction, block, position);
    else writeServer(transaction, block, position);
  }
  for (const { id: groupId, services } of groups) {
    for (const [position, values] of services.entries()) {
      const { id, icon, integration, ...details } = values;
      const row = {
        ...details,
        iconImageId: icon?.imageId ?? null,
        iconOnDarkImageId: icon?.onDarkImageId ?? null,
        groupId,
        position,
      };
      transaction
        .insert(service)
        .values({ id, ...row })
        .onConflictDoUpdate({ target: service.id, set: row })
        .run();
      writeIntegration(transaction, id, integration);
    }
  }
  const groupIds = groups.map(({ id }) => id);
  const serviceIds = groups.flatMap(({ services }) => services.map(({ id }) => id));
  transaction.delete(service).where(notInArray(service.id, serviceIds)).run();
  transaction.delete(group).where(notInArray(group.id, groupIds)).run();
  const blockIds = changed.blocks.map(({ id }) => id);
  transaction.delete(server).where(notInArray(server.id, blockIds)).run();
}

function writeIntegration(
  transaction: Transaction,
  serviceId: string,
  integration: Service["integration"],
) {
  if (!integration) {
    transaction.delete(serviceIntegration).where(eq(serviceIntegration.serviceId, serviceId)).run();
    return;
  }
  const { key, credentials, ...details } = integration;
  const changed = changedSecret(key);
  const known = transaction
    .select({ credentials: serviceIntegration.credentials })
    .from(serviceIntegration)
    .where(eq(serviceIntegration.serviceId, serviceId))
    .get();
  const values = {
    ...details,
    credentials: changedCredentials(credentials, known?.credentials ?? {}),
    ...(changed && { key: changed.text, isKeyMissing: changed.isMissing }),
  };
  transaction
    .insert(serviceIntegration)
    .values({ serviceId, ...values })
    .onConflictDoUpdate({ target: serviceIntegration.serviceId, set: values })
    .run();
}

/** One that was given up leaves nothing behind. One that is missing stays, as null. */
function changedCredentials(
  credentials: ServiceIntegration["credentials"],
  known: IntegrationRow["credentials"],
): IntegrationRow["credentials"] {
  const changed: IntegrationRow["credentials"] = {};
  for (const name of credentialNames) {
    const secret = credentials[name];
    if (!secret || secret.kind === "none") continue;
    const values = changedSecret(secret);
    changed[name] = values ? values.text : (known[name] ?? null);
  }
  return changed;
}

function writeGroup(transaction: Transaction, block: Group, position: number) {
  const { kind: _kind, id, services: _services, ...details } = block;
  const values = { ...details, position };
  transaction
    .insert(group)
    .values({ id, ...values })
    .onConflictDoUpdate({ target: group.id, set: values })
    .run();
}

function writeServer(transaction: Transaction, block: Server, position: number) {
  const { kind: _kind, id, password, ...details } = block;
  const changed = changedSecret(password);
  const values = {
    ...details,
    position,
    ...(changed && { password: changed.text, isPasswordMissing: changed.isMissing }),
  };
  transaction
    .insert(server)
    .values({ id, ...values })
    .onConflictDoUpdate({ target: server.id, set: values })
    .run();
}
