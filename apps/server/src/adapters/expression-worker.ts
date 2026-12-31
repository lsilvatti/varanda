import { parentPort, workerData } from "node:worker_threads";
import {
  type CompiledQuery,
  compileQuery,
  getRegisteredFunctions,
} from "@jmespath-community/jmespath";
import type { IntegrationTest } from "@varanda/contract";
import type { Answers } from "../integrations/ports.ts";
import {
  type Expressions,
  expressionsOf,
  IntegrationError,
  resultsOf,
} from "../integrations/results.ts";

export type ExpressionWork = { answers: Answers; expressions: Expressions };
/** It is ready once only the expressions are left to do, and time starts to count. */
export type WorkerMessage = "ready" | IntegrationTest;

const post = (message: WorkerMessage) => parentPort?.postMessage(message);

try {
  post(read(workerData));
} catch (error) {
  if (!(error instanceof IntegrationError)) throw error;
  post({ isSuccessful: false, reason: error.reason });
}

/** What leaves the thread is already small and checked, so that it costs the server nothing. */
function read({ answers, expressions }: ExpressionWork): IntegrationTest {
  const parsed = Object.fromEntries(
    Object.entries(answers).map(([route, answer]) => [route, parse(answer)]),
  );
  post("ready");
  const queries = new Map(
    expressionsOf(expressions).map((expression) => [expression, compile(expression)]),
  );
  return resultsOf(expressions, parsed, (expression, data) =>
    // Every expression was compiled above.
    evaluate(queries.get(expression) as CompiledQuery, data),
  );
}

function parse(answer: string): unknown {
  try {
    return JSON.parse(answer);
  } catch {
    throw new IntegrationError("not-json");
  }
}

function compile(expression: string): CompiledQuery {
  try {
    // Without the list, a function that does not exist is only noticed when it is called.
    return compileQuery(expression, { allowedFunctions: getRegisteredFunctions() });
  } catch {
    throw new IntegrationError("invalid-expression");
  }
}

function evaluate(query: CompiledQuery, data: unknown): unknown {
  try {
    return query(data);
  } catch (error) {
    // A text, a list or a stack larger than the engine allows.
    if (error instanceof RangeError) throw new IntegrationError("expression-timeout");
    // The library has one kind of error for everything, and only the message tells this one apart.
    const isMisused = error instanceof Error && error.message.startsWith("Invalid arity");
    throw new IntegrationError(isMisused ? "invalid-expression" : "answer-changed");
  }
}
