import { Worker } from "node:worker_threads";
import {
  type IntegrationFailure,
  type IntegrationTest,
  maximumExpressionLength,
} from "@varanda/contract";
import { maximumAnswerBytes, type ReadAnswers } from "../integrations/ports.ts";
import { expressionsOf } from "../integrations/results.ts";
import type { ExpressionWork, WorkerMessage } from "./expression-worker.ts";

/** To start and to read the JSON, which only a machine without resources would exceed. */
const preparationInMilliseconds = 10_000;

/**
 * Evaluates JMESPath in a thread of its own for each reading, because nothing else can stop an
 * expression that takes too long. It is no sandbox for hostile code. See ADR 0009.
 */
export function createExpressions({
  timeoutInMilliseconds = 1_000,
  memoryInMegabytes = 256,
} = {}): ReadAnswers {
  return async (answers, { figures, list }) => {
    if (Object.values(answers).some((answer) => Buffer.byteLength(answer) > maximumAnswerBytes))
      return failure("answer-too-large");
    if (expressionsOf({ figures, list }).some(({ length }) => length > maximumExpressionLength))
      return failure("invalid-expression");

    // Only these parts, whatever else the caller passed along with them.
    const workerData: ExpressionWork = { answers, expressions: { figures, list } };
    return new Promise<IntegrationTest>((resolve, reject) => {
      const worker = new Worker(new URL("./expression-worker.ts", import.meta.url), {
        workerData,
        env: {},
        execArgv: [],
        resourceLimits: { maxOldGenerationSizeMb: memoryInMegabytes },
      });
      const settle = (settlePromise: () => void) => {
        clearTimeout(timer);
        settlePromise();
        void worker.terminate();
      };
      const stopAfter = (milliseconds: number) =>
        setTimeout(() => settle(() => resolve(failure("expression-timeout"))), milliseconds);

      let timer = stopAfter(preparationInMilliseconds);
      worker.on("message", (message: WorkerMessage) => {
        if (message === "ready") {
          clearTimeout(timer);
          timer = stopAfter(timeoutInMilliseconds);
        } else settle(() => resolve(message));
      });
      worker.on("error", (error: NodeJS.ErrnoException) =>
        settle(() =>
          error.code === "ERR_WORKER_OUT_OF_MEMORY"
            ? resolve(failure("expression-timeout"))
            : reject(error),
        ),
      );
    });
  };
}

const failure = (reason: IntegrationFailure) => ({ isSuccessful: false, reason }) as const;
