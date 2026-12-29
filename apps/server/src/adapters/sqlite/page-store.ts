import { defaultHeader, groupsOf, type Page, type Service } from "@varanda/contract";
import { asc, notInArray } from "drizzle-orm";
import type { PageStore } from "../../page/ports.ts";
import { deletingReplacedImages } from "./image-store.ts";
import type { AppDatabase } from "./open-database.ts";
import { group, page, service } from "./schema.ts";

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
          return changed;
        },
        { behavior: "immediate" },
      );
    },
  };
}

function readPage(transaction: Transaction): Page {
  const groups = transaction.select().from(group).orderBy(asc(group.position)).all();
  const services = transaction.select().from(service).orderBy(asc(service.position)).all();
  const whole = transaction.select().from(page).get();
  return {
    width: whole?.width ?? "normal",
    header: whole?.header ?? defaultHeader,
    blocks: groups.map(({ position: _position, ...group }) => ({
      kind: "group",
      ...group,
      services: services.filter(({ groupId }) => groupId === group.id).map(toService),
    })),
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
  for (const [position, { kind: _kind, id, services: _services, ...details }] of groups.entries()) {
    const values = { ...details, position };
    transaction
      .insert(group)
      .values({ id, ...values })
      .onConflictDoUpdate({ target: group.id, set: values })
      .run();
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
}
