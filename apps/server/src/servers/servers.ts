import { isDeepStrictEqual } from "node:util";
import {
  type Figures,
  figureOptions,
  historyInMinutes,
  type Server,
  type ServerReport,
  type ServerTestRequest,
  type UsageMoment,
} from "@varanda/contract";
import type { Clock } from "../clock.ts";
import { RefusedError } from "../errors.ts";
import type { PageStore } from "../page/ports.ts";
import { isSameOrigin } from "./address.ts";
import type { ReadFigures, ServerStore, ServerTarget } from "./ports.ts";

/** Shorter than the time between two questions of a browser, so that each one brings news. */
const freshForInMilliseconds = 4_000;
/** Older figures would pass for current ones. */
const staleAfterInMilliseconds = 15_000;
const failuresUntilOffline = 2;

/** Shorter than a column of the chart, so that none is left empty. */
export const collectionIntervalInMilliseconds = 8_000;

type Dependencies = {
  pages: Pick<PageStore, "read">;
  serverStore: ServerStore;
  readFigures: ReadFigures;
  clock: Clock;
};

type Reading = {
  target: ServerTarget;
  askedAt: number;
  figures: Figures | null;
  readAt: number;
  history: UsageMoment[];
  failures: number;
  failingSince: Date | null;
  pending?: Promise<void> | undefined;
};

export type Servers = ReturnType<typeof createServers>;

/**
 * Asks a server for its figures when someone wants to see them, once for everybody, and all the
 * time when it has a history to draw. They stay in memory: saving them would wear out SD cards.
 */
export function createServers({ pages, serverStore, readFigures, clock }: Dependencies) {
  const readings = new Map<string, Reading>();

  /** What another address or login said is not about this one. */
  function readingOf(id: string, target: ServerTarget) {
    const known = readings.get(id);
    if (known && isDeepStrictEqual(known.target, target)) return known;
    const reading: Reading = { target, askedAt: Number.NEGATIVE_INFINITY, ...nothingRead };
    readings.set(id, reading);
    return reading;
  }

  async function ask(reading: Reading) {
    const now = clock();
    const sinceLast = now.getTime() - reading.askedAt;
    // While nobody was looking it may have answered, so an old failure does not count.
    if (sinceLast > staleAfterInMilliseconds && reading.failures < failuresUntilOffline) {
      Object.assign(reading, { failures: 0, failingSince: null });
    }
    reading.askedAt = now.getTime();
    const result = await readFigures(reading.target);
    if (result.isReachable) {
      const { figures } = result;
      const readAt = clock();
      Object.assign(reading, {
        figures,
        readAt: readAt.getTime(),
        history: [...recent(reading.history, readAt), usageOf(figures, readAt)],
        failures: 0,
        failingSince: null,
      });
    } else {
      reading.failures += 1;
      reading.failingSince ??= now;
    }
  }

  /** Waits for a question that is already on its way instead of asking again. */
  async function askWhenDue(reading: Reading) {
    if (clock().getTime() - reading.askedAt >= freshForInMilliseconds) {
      reading.pending ??= ask(reading).finally(() => {
        reading.pending = undefined;
      });
    }
    await reading.pending;
  }

  function report({ figures, readAt, history, failures, failingSince }: Reading): ServerReport {
    if (failures >= failuresUntilOffline) {
      const offlineSince = failingSince?.toISOString() ?? null;
      return { state: "offline", offlineSince, figures: null, history: [] };
    }
    const isCurrent = figures && clock().getTime() - readAt <= staleAfterInMilliseconds;
    return isCurrent
      ? { state: "online", offlineSince: null, figures, history: recent(history, clock()) }
      : { state: "unknown", offlineSince: null, figures: null, history: [] };
  }

  return {
    async getReport(id: string): Promise<ServerReport> {
      const target = await serverStore.find(id);
      if (!target) {
        readings.delete(id);
        throw new RefusedError("not-found");
      }
      const reading = readingOf(id, target);
      await askWhenDue(reading);
      return report(reading);
    },

    /**
     * Keeps the last minutes of each server that draws them, for whoever arrives later. Does not
     * wait for the answers, so that a slow server leaves no gaps in the history of the others.
     */
    async collectHistories() {
      const { blocks } = await pages.read();
      for (const block of blocks) {
        if (block.kind !== "server" || !drawsHistory(block)) continue;
        const target = await serverStore.find(block.id);
        if (target) void askWhenDue(readingOf(block.id, target));
      }
    },

    /** Before saving, so the password may be typed or already stored for the same address. */
    async test({ id, password, ...rest }: ServerTestRequest) {
      if (password.kind !== "stored") {
        const text = password.kind === "typed" ? password.text : null;
        return readFigures({ ...rest, password: text });
      }
      const known = await serverStore.find(id);
      if (!known || !isSameOrigin(known.address, rest.address)) {
        throw new RefusedError("invalid-request");
      }
      return readFigures({ ...rest, password: known.password });
    },
  };
}

const drawsHistory = ({ figuresShownAs, figureChoices }: Server) =>
  figureChoices.some(
    ({ kind, isShown, shownAs }) =>
      isShown &&
      figureOptions[kind].styles.includes("history") &&
      (shownAs ?? figuresShownAs) === "history",
  );

const recent = (history: UsageMoment[], now: Date) =>
  history.filter(({ readAt }) => now.getTime() - Date.parse(readAt) < historyInMinutes * 60 * 1000);

const usageOf = ({ processor, memory, gpus, adapters }: Figures, readAt: Date): UsageMoment => ({
  readAt: readAt.toISOString(),
  processor: processor?.usedPercent ?? null,
  memory: memory?.usedPercent ?? null,
  gpus: gpus.map(({ id, usedPercent }) => ({ id, usedPercent })),
  adapters: adapters.map(({ name, ...speeds }) => speeds),
});

const nothingRead = { figures: null, readAt: 0, history: [], failures: 0, failingSince: null };
