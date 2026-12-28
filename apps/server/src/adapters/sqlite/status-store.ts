import { notInArray } from "drizzle-orm";
import type { StatusStore } from "../../status/ports.ts";
import type { AppDatabase } from "./open-database.ts";
import { serviceStatus } from "./schema.ts";

export function createStatusStore(database: AppDatabase): StatusStore {
  return {
    async readAll() {
      return database.select().from(serviceStatus).all();
    },
    async save({ serviceId, ...values }) {
      database
        .insert(serviceStatus)
        .values({ serviceId, ...values })
        .onConflictDoUpdate({ target: serviceStatus.serviceId, set: values })
        .run();
    },
    async removeAllExcept(serviceIds) {
      database.delete(serviceStatus).where(notInArray(serviceStatus.serviceId, serviceIds)).run();
    },
  };
}
