import type { Statuses } from "@varanda/contract";
import type { Clock } from "../clock.ts";
import type { PageStore } from "../page/ports.ts";
import { nothingObserved, type Observation, observe } from "./observation.ts";
import type { CheckTarget, RunCheck, StatusStore } from "./ports.ts";

type Dependencies = {
  pages: Pick<PageStore, "read">;
  statusStore: StatusStore;
  runCheck: RunCheck;
  clock: Clock;
};

type CheckedService = CheckTarget & { serviceId: string };

export type Monitor = ReturnType<typeof createMonitor>;

/**
 * Keeps the latest Check of each Service in memory, and saves only changes of state: writing every
 * result would wear out SD cards.
 */
export function createMonitor({ pages, statusStore, runCheck, clock }: Dependencies) {
  const observations = new Map<string, Observation & { address: string }>();
  const inProgress = new Set<string>();
  let restoring: Promise<void> | undefined;

  async function restore() {
    for (const { serviceId, address, state, since } of await statusStore.readAll()) {
      observations.set(serviceId, { ...nothingObserved, address, state, since });
    }
  }

  async function readCheckedServices(): Promise<CheckedService[]> {
    restoring ??= restore();
    await restoring;
    const { groups } = await pages.read();
    return groups
      .flatMap(({ services }) => services)
      .filter(({ isChecked }) => isChecked)
      .map(({ id, url, checkAddress, acceptsInvalidCertificate }) => ({
        serviceId: id,
        address: checkAddress ?? url,
        acceptsInvalidCertificate,
      }));
  }

  /** What was observed at another address says nothing about the current one. */
  function findObservation({ serviceId, address }: CheckedService) {
    const found = observations.get(serviceId);
    return found?.address === address ? found : undefined;
  }

  async function check(service: CheckedService) {
    const { serviceId, address, acceptsInvalidCertificate } = service;
    if (inProgress.has(serviceId)) return;
    inProgress.add(serviceId);
    try {
      const result = await runCheck({ address, acceptsInvalidCertificate });
      const previous = findObservation(service) ?? nothingObserved;
      const { state, since, ...rest } = observe(previous, result, clock());
      if (state !== "unknown" && since && state !== previous.state) {
        await statusStore.save({ serviceId, address, state, since });
      }
      observations.set(serviceId, { address, state, since, ...rest });
    } finally {
      inProgress.delete(serviceId);
    }
  }

  return {
    async checkAll() {
      const services = await readCheckedServices();
      const ids = services.map(({ serviceId }) => serviceId);
      for (const id of observations.keys()) if (!ids.includes(id)) observations.delete(id);
      await statusStore.removeAllExcept(ids);
      await Promise.all(services.map(check));
    },

    /** Checks only what has not been observed yet, such as a Service that was just added. */
    async checkNew() {
      const services = await readCheckedServices();
      await Promise.all(services.filter((service) => !findObservation(service)).map(check));
    },

    async getStatuses(): Promise<Statuses> {
      const services = await readCheckedServices();
      return {
        statuses: services.map((service) => {
          const observation = findObservation(service) ?? nothingObserved;
          return {
            serviceId: service.serviceId,
            state: observation.state,
            since: observation.since?.toISOString() ?? null,
            latencyInMilliseconds: observation.latencyInMilliseconds,
          };
        }),
      };
    },
  };
}
