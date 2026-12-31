import type { IntegrationTest } from "@varanda/contract";
import type { Expressions } from "./results.ts";

/** Larger ones are refused. Whoever fetches one can stop there. */
export const maximumAnswerBytes = 10_000_000;

/** What each route answered, by its name and still as text, because reading JSON takes time. */
export type Answers = Record<string, string>;

/**
 * Never gets the key or the extra fields, so that no expression can show them. Whatever is wrong
 * with the answers or with an expression is one of the reasons, and it rejects only when it could
 * not work at all.
 */
export type ReadAnswers = (answers: Answers, expressions: Expressions) => Promise<IntegrationTest>;
