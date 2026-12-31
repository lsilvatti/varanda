import { isDeepStrictEqual } from "node:util";
import {
  credentialNames,
  type IntegrationDefinition,
  type IntegrationFailure,
  type IntegrationReport,
  type IntegrationTest,
  type IntegrationTestRequest,
  type SessionLogin,
  sessionLogins,
} from "@varanda/contract";
import type { Clock } from "../clock.ts";
import { RefusedError } from "../errors.ts";
import { isSameOrigin } from "../servers/address.ts";
import type { SettingsStore } from "../settings/ports.ts";
import { readSettings } from "../settings/settings.ts";
import { addressOf } from "./address.ts";
import type {
  FetchAnswers,
  FetchResult,
  IntegratedService,
  IntegrationStore,
  IntegrationTarget,
  LogIn,
  LogInRequest,
  LogOut,
  ReadAnswers,
  SentKey,
} from "./ports.ts";
import type { Results } from "./results.ts";
import { createSession } from "./session.ts";

/** Older figures would pass for current ones. */
const intervalsUntilStale = 3;

type Dependencies = {
  integrationStore: IntegrationStore;
  settingsStore: Pick<SettingsStore, "read">;
  fetchAnswers: FetchAnswers;
  logIn: LogIn;
  logOut: LogOut;
  readAnswers: ReadAnswers;
  clock: Clock;
};

type Secret = IntegrationTestRequest["integration"]["key"];

/** One place to ask, with what it needs to answer. */
type Connection = {
  ask: () => Promise<FetchResult>;
  /** Leaves no session open. */
  end: () => Promise<void>;
};

type Reading = {
  target: IntegrationTarget;
  connection: Connection;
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
  const { integrationStore, settingsStore, readAnswers, clock } = dependencies;
  const readings = new Map<string, Reading>();

  /** What was said at another address, or to another key, is not about this one. */
  function readingOf(serviceId: string, target: IntegrationTarget) {
    const known = readings.get(serviceId);
    if (known && isDeepStrictEqual(known.target, target)) return known;
    forget(serviceId);
    const reading: Reading = {
      target,
      connection: connectionTo(dependencies, target),
      askedAt: Number.NEGATIVE_INFINITY,
      results: null,
      readAt: 0,
      failure: null,
    };
    readings.set(serviceId, reading);
    return reading;
  }

  function forget(serviceId: string) {
    const known = readings.get(serviceId);
    if (!known) return;
    readings.delete(serviceId);
    endConnectionOf(known);
  }

  function endConnectionOf({
    pending = Promise.resolve(),
    connection,
  }: Pick<Reading, "connection" | "pending">) {
    // A question still on its way may open a session.
    pending.then(connection.end, connection.end);
  }

  async function ask(
    { definition: { figures, list } }: IntegrationTarget,
    connection: Connection,
  ): Promise<IntegrationTest> {
    const fetched = await connection.ask();
    if (!fetched.isSuccessful) return { isSuccessful: false, reason: fetched.reason };
    return readAnswers(fetched.answers, { figures, list });
  }

  function record(reading: Reading, result: IntegrationTest) {
    if (result.isSuccessful) {
      Object.assign(reading, { results: result, readAt: clock().getTime(), failure: null });
    } else reading.failure = result.reason;
  }

  async function refresh(reading: Reading) {
    reading.askedAt = clock().getTime();
    record(reading, await ask(reading.target, reading.connection));
  }

  /** A refused key or login would be refused again, and asking on and on can lock an account. */
  const isDue = ({ failure, askedAt }: Reading, interval: number) =>
    failure !== "wrong-key" && clock().getTime() - askedAt >= interval;

  /** With what is stored only when it goes where it was given for, to be used in the same way. */
  async function targetOf(request: IntegrationTestRequest): Promise<IntegrationTarget> {
    const { integrationId, key, credentials, extraFields } = request.integration;
    const definition = await integrationStore.findDefinition(integrationId);
    if (!definition) throw new RefusedError("not-found");
    const target: IntegrationTarget = {
      integrationId,
      definition,
      address: addressOf(request),
      acceptsInvalidCertificate: request.acceptsInvalidCertificate,
      key: null,
      credentials: {},
      extraFields,
    };
    let known: IntegrationTarget | undefined;
    if ([key, ...Object.values(credentials)].some(({ kind }) => kind === "stored")) {
      known = (await integrationStore.findService(request.id))?.target;
      if (!known || !canShareKey(known, target)) throw new RefusedError("invalid-request");
    }
    target.key = textOf(key, known?.key);
    for (const name of credentialNames) {
      const text = textOf(credentials[name], known?.credentials[name]);
      if (text) target.credentials[name] = text;
    }
    return target;
  }

  return {
    list: () => integrationStore.list(),

    async getReport(serviceId: string): Promise<IntegrationReport> {
      const service = await integrationStore.findService(serviceId);
      if (!service) {
        forget(serviceId);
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
      // Never with the session of what is saved, which says nothing about the login itself.
      const connection = connectionTo(dependencies, target);
      let unused: Pick<Reading, "connection" | "pending"> = { connection };
      try {
        const result = await ask(target, connection);
        const reading = readings.get(request.id);
        if (reading && isDeepStrictEqual(reading.target, target)) {
          reading.askedAt = askedAt;
          record(reading, result);
          if (result.isSuccessful) {
            // This session is known to work, and the one before it may not.
            unused = { connection: reading.connection, pending: reading.pending };
            reading.connection = connection;
          }
        }
        return result;
      } finally {
        endConnectionOf(unused);
      }
    },
  };
}

function connectionTo(
  dependencies: Pick<Dependencies, "fetchAnswers" | "logIn" | "logOut">,
  target: IntegrationTarget,
): Connection {
  const { definition, address, acceptsInvalidCertificate } = target;
  const question = {
    address,
    acceptsInvalidCertificate,
    routes: definition.routes,
    extraFields: filledIn(definition, target.extraFields),
  };
  const end = async () => {};
  const missing: Connection = {
    ask: async () => ({ isSuccessful: false, reason: "missing-key" }),
    end,
  };
  if (definition.key.kind === "session") {
    const { login } = definition.key;
    const credentials = credentialsFor(login, target.credentials);
    if (!credentials) return missing;
    const request = { login, address, acceptsInvalidCertificate, credentials };
    const session = createSession(dependencies, request);
    return { ask: () => session.ask(question), end: session.end };
  }
  const key = sentKey(definition.key, target.key);
  return key ? { ask: () => dependencies.fetchAnswers({ ...question, key }), end } : missing;
}

function textOf(secret: Secret | undefined, stored: string | null | undefined) {
  if (secret?.kind === "typed") return secret.text;
  return (secret?.kind === "stored" && stored) || null;
}

/** Whether a key or login given for one may be sent to the other. */
export const canShareKey = (one: IntegrationTarget, other: IntegrationTarget) =>
  one.integrationId === other.integrationId &&
  isSameOrigin(one.address, other.address) &&
  sendsKeyAlike(one.definition, other.definition);

type KeyUse = Pick<IntegrationDefinition, "key" | "routes">;

/** Whether both send the key in the same way, to the same routes. */
export const sendsKeyAlike = (one: KeyUse, other: KeyUse) =>
  isDeepStrictEqual(one.key, other.key) && isDeepStrictEqual(one.routes, other.routes);

/** Undefined when one is needed and there is none. */
export function sentKey(
  placement: Exclude<IntegrationDefinition["key"], { kind: "session" }>,
  text: string | null,
) {
  if (placement.kind === "none") return placement;
  return text === null ? undefined : ({ ...placement, text } satisfies SentKey);
}

/** Undefined when the login needs one that is not there. */
function credentialsFor(login: SessionLogin, all: IntegrationTarget["credentials"]) {
  const credentials: LogInRequest["credentials"] = {};
  for (const name of sessionLogins[login]) {
    const text = all[name];
    if (!text) return undefined;
    credentials[name] = text;
  }
  return credentials;
}

export const filledIn = (
  { extraFields }: Pick<IntegrationDefinition, "extraFields">,
  values: Record<string, string>,
) =>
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
