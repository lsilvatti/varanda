import { isDeepStrictEqual } from "node:util";
import type {
  IntegrationDefinition,
  IntegrationFailure,
  IntegrationReport,
  IntegrationTest,
  IntegrationTestRequest,
} from "@varanda/contract";
import type { Clock } from "../clock.ts";
import { RefusedError } from "../errors.ts";
import { isSameOrigin } from "../servers/address.ts";
import type { SettingsStore } from "../settings/ports.ts";
import { readSettings } from "../settings/settings.ts";
import { addressOf } from "./address.ts";
import type {
  FetchAnswers,
  IntegratedService,
  IntegrationStore,
  IntegrationTarget,
  ReadAnswers,
  SentKey,
} from "./ports.ts";
import type { Results } from "./results.ts";

/** Older figures would pass for current ones. */
const intervalsUntilStale = 3;

type Dependencies = {
  integrationStore: IntegrationStore;
  settingsStore: Pick<SettingsStore, "read">;
  fetchAnswers: FetchAnswers;
  readAnswers: ReadAnswers;
  clock: Clock;
};

type Reading = {
  target: IntegrationTarget;
  askedAt: number;
  results: Results | null;
  readAt: number;
  /** Of the last question. The results of an earlier one can still be current. */
  failure: IntegrationFailure | null;
  pending?: Promise<void> | undefined;
};

export type Integrations = ReturnType<typeof createIntegrations>;

/**
 * Asks a Service for its figures only when someone wants to see them, once for everybody. They stay
 * in memory, and what goes wrong here says nothing about the Status of the Service.
 */
export function createIntegrations(dependencies: Dependencies) {
  const { integrationStore, settingsStore, fetchAnswers, readAnswers, clock } = dependencies;
  const readings = new Map<string, Reading>();

  /** What was said at another address, or to another key, is not about this one. */
  function readingOf(serviceId: string, target: IntegrationTarget) {
    const known = readings.get(serviceId);
    if (known && isDeepStrictEqual(known.target, target)) return known;
    const reading: Reading = {
      target,
      askedAt: Number.NEGATIVE_INFINITY,
      results: null,
      readAt: 0,
      failure: null,
    };
    readings.set(serviceId, reading);
    return reading;
  }

  async function ask(target: IntegrationTarget): Promise<IntegrationTest> {
    const { definition, address, acceptsInvalidCertificate } = target;
    const key = sentKey(definition.key, target.key);
    if (!key) return { isSuccessful: false, reason: "missing-key" };
    const fetched = await fetchAnswers({
      address,
      acceptsInvalidCertificate,
      routes: definition.routes,
      extraFields: filledIn(definition, target.extraFields),
      key,
    });
    if (!fetched.isSuccessful) return fetched;
    const { figures, list } = definition;
    return readAnswers(fetched.answers, { figures, list });
  }

  function record(reading: Reading, result: IntegrationTest) {
    if (result.isSuccessful) {
      Object.assign(reading, { results: result, readAt: clock().getTime(), failure: null });
    } else reading.failure = result.reason;
  }

  async function refresh(reading: Reading) {
    reading.askedAt = clock().getTime();
    record(reading, await ask(reading.target));
  }

  /** A refused key would be refused again, and asking on and on can lock an account. */
  const isDue = ({ failure, askedAt }: Reading, interval: number) =>
    failure !== "wrong-key" && clock().getTime() - askedAt >= interval;

  /** With the stored key only when it goes where it was given for, to be used in the same way. */
  async function targetOf(request: IntegrationTestRequest): Promise<IntegrationTarget> {
    const { integrationId, key, extraFields } = request.integration;
    const definition = await integrationStore.findDefinition(integrationId);
    if (!definition) throw new RefusedError("not-found");
    const target: IntegrationTarget = {
      integrationId,
      definition,
      address: addressOf(request),
      acceptsInvalidCertificate: request.acceptsInvalidCertificate,
      key: key.kind === "typed" ? key.text : null,
      extraFields,
    };
    if (key.kind !== "stored") return target;
    const known = (await integrationStore.findService(request.id))?.target;
    if (!known || !canShareKey(known, target)) throw new RefusedError("invalid-request");
    return { ...target, key: known.key };
  }

  return {
    list: () => integrationStore.list(),

    async getReport(serviceId: string): Promise<IntegrationReport> {
      const service = await integrationStore.findService(serviceId);
      if (!service) {
        readings.delete(serviceId);
        throw new RefusedError("not-found");
      }
      const { integrationIntervalInSeconds } = await readSettings(settingsStore);
      const interval = integrationIntervalInSeconds * 1000;
      const reading = readingOf(serviceId, service.target);
      if (isDue(reading, interval)) {
        reading.pending ??= refresh(reading).finally(() => {
          reading.pending = undefined;
        });
      }
      await reading.pending;
      const isCurrent = clock().getTime() - reading.readAt <= interval * intervalsUntilStale;
      return reportOf(service, isCurrent ? reading.results : null, reading.failure);
    },

    /** Before saving, so nothing of it is kept unless it is what was saved already. */
    async test(request: IntegrationTestRequest): Promise<IntegrationTest> {
      const target = await targetOf(request);
      const askedAt = clock().getTime();
      const result = await ask(target);
      const reading = readings.get(request.id);
      if (reading && isDeepStrictEqual(reading.target, target)) {
        reading.askedAt = askedAt;
        record(reading, result);
      }
      return result;
    },
  };
}

/** Whether a key given for one may be sent to the other. */
export const canShareKey = (one: IntegrationTarget, other: IntegrationTarget) =>
  one.integrationId === other.integrationId &&
  isSameOrigin(one.address, other.address) &&
  isDeepStrictEqual(one.definition.key, other.definition.key) &&
  isDeepStrictEqual(one.definition.routes, other.definition.routes);

/** Undefined when one is needed and there is none. */
function sentKey(placement: IntegrationDefinition["key"], text: string | null) {
  if (placement.kind === "none") return placement;
  // Planned: no ready-made Integration has one yet, and no other can.
  if (placement.kind === "session") throw new Error("Logins with a session do not work yet");
  return text === null ? undefined : ({ ...placement, text } satisfies SentKey);
}

const filledIn = ({ extraFields }: IntegrationDefinition, values: Record<string, string>) =>
  Object.fromEntries(
    extraFields.flatMap(({ name, default: usual }) => {
      const value = values[name] || usual;
      return value ? [[name, value]] : [];
    }),
  );

/** Without current results, each figure is there without a value. */
function reportOf(
  { target, hiddenFigures, hidesList }: IntegratedService,
  results: Results | null,
  failure: IntegrationFailure | null,
): IntegrationReport {
  const figures: IntegrationReport["figures"] =
    results?.figures ??
    target.definition.figures.map(({ id, description, unit }) => ({
      id,
      description,
      unit,
      value: null,
    }));
  return {
    figures: figures.filter(({ id }) => !hiddenFigures.includes(id)),
    list: hidesList ? null : (results?.list ?? null),
    failure,
  };
}
