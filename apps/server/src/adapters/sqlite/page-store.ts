import { type Group, groupsOf, type Page, type Server, type Service } from "@varanda/contract";
import { asc, notInArray } from "drizzle-orm";
import type { PageStore } from "../../page/ports.ts";
import { completeHeader } from "./complete-header.ts";
import { deletingReplacedImages } from "./image-store.ts";
import type { AppDatabase } from "./open-database.ts";
import { group, page, server, service } from "./schema.ts";

type Transaction = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];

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

function readPage(transaction: Transaction): Page {
  const groups = transaction.select().from(group).all();
  const services = transaction.select().from(service).orderBy(asc(service.position)).all();
  const servers = transaction.select().from(server).all();
  const whole = transaction.select().from(page).get();
  const blocks = [
    ...groups.map(({ position, ...group }) => ({
      position,
      block: {
        kind: "group" as const,
        ...group,
        services: services.filter(({ groupId }) => groupId === group.id).map(toService),
      },
    })),
    ...servers.map(({ position, password, ...server }) => ({
      position,
      block: {
        kind: "server" as const,
        ...server,
        password: { kind: password === null ? ("none" as const) : ("stored" as const) },
      },
    })),
  ];
  return {
    width: whole?.width ?? "normal",
    header: completeHeader(whole?.header),
    blocks: blocks.sort((a, b) => a.position - b.position).map(({ block }) => block),
  };
}

function toService(row: typeof service.$inferSelect): Service {
  const { groupId: _groupId, position: _position, ...values } = row;
  const { iconImageId: imageId, iconOnDarkImageId: onDarkImageId, ...details } = values;
  return { ...details, icon: imageId === null ? null : { imageId, onDarkImageId } };
}

/** Updates rows instead of recreating them, so data that refers to a Service survives an edit. */
function writePage(transaction: Transaction, changed: Page) {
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
    for (const [position, { id, icon, ...details }] of services.entries()) {
      const values = {
        ...details,
        iconImageId: icon?.imageId ?? null,
        iconOnDarkImageId: icon?.onDarkImageId ?? null,
        groupId,
        position,
      };
      transaction
        .insert(service)
        .values({ id, ...values })
        .onConflictDoUpdate({ target: service.id, set: values })
        .run();
    }
  }
  const groupIds = groups.map(({ id }) => id);
  const serviceIds = groups.flatMap(({ services }) => services.map(({ id }) => id));
  transaction.delete(service).where(notInArray(service.id, serviceIds)).run();
  transaction.delete(group).where(notInArray(group.id, groupIds)).run();
  const blockIds = changed.blocks.map(({ id }) => id);
  transaction.delete(server).where(notInArray(server.id, blockIds)).run();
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
  const values = { ...details, position };
  // A stored one is not in the Page, so it is left as it is.
  const newPassword =
    password.kind === "stored"
      ? {}
      : { password: password.kind === "typed" ? password.text : null };
  transaction
    .insert(server)
    .values({ id, ...values, ...newPassword })
    .onConflictDoUpdate({ target: server.id, set: { ...values, ...newPassword } })
    .run();
}
