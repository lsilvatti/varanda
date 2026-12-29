import { defaultHeader, type Page } from "@varanda/contract";
import { asc, notInArray } from "drizzle-orm";
import type { PageStore } from "../../page/ports.ts";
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
          writePage(transaction, changed);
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
    groups: groups.map(({ position: _position, ...group }) => ({
      ...group,
      services: services
        .filter(({ groupId }) => groupId === group.id)
        .map(({ groupId: _groupId, position: _position, ...service }) => service),
    })),
  };
}

/** Updates rows instead of recreating them, so data that refers to a Service survives an edit. */
function writePage(transaction: Transaction, { width, header, groups }: Page) {
  transaction
    .insert(page)
    .values({ width, header })
    .onConflictDoUpdate({ target: page.id, set: { width, header } })
    .run();
  for (const [position, { id, services: _services, ...details }] of groups.entries()) {
    const values = { ...details, position };
    transaction
      .insert(group)
      .values({ id, ...values })
      .onConflictDoUpdate({ target: group.id, set: values })
      .run();
  }
  for (const { id: groupId, services } of groups) {
    for (const [position, { id, ...details }] of services.entries()) {
      const values = { ...details, groupId, position };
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
