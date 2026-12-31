import {
  type IntegrationDefinition,
  type IntegrationFailure,
  type IntegrationTest,
  maximumListRows,
  maximumResultTextLength,
} from "@varanda/contract";

/** The parts of a definition that read an answer. The others say how to ask for it. */
export type Expressions = Pick<IntegrationDefinition, "figures" | "list">;
export type Results = Extract<IntegrationTest, { isSuccessful: true }>;
type List = NonNullable<Expressions["list"]>;

export class IntegrationError extends Error {
  readonly reason: IntegrationFailure;

  constructor(reason: IntegrationFailure) {
    super(reason);
    this.reason = reason;
  }
}

export function expressionsOf({ figures, list }: Expressions): string[] {
  const { rows, title, detail, progress } = list ?? {};
  return [...figures.map(({ expression }) => expression), rows, title, detail, progress].filter(
    (expression) => expression !== undefined,
  );
}

/** Throws "answer-changed" when the expression does not fit the data. */
export type Evaluate = (expression: string, data: unknown) => unknown;

/** Whatever is missing or has the wrong type is refused, so that it is never taken for a zero. */
export function resultsOf(
  { figures, list }: Expressions,
  answers: unknown,
  evaluate: Evaluate,
): Results {
  return {
    isSuccessful: true,
    figures: figures.map(({ id, description, expression, unit }) => {
      const value = evaluate(expression, answers);
      return unit === "text"
        ? { id, description, unit, value: required(textFrom(value)) }
        : { id, description, unit, value: required(numberFrom(value)) };
    }),
    list: list ? listFrom(list, answers, evaluate) : null,
  };
}

function listFrom(list: List, answers: unknown, evaluate: Evaluate): Results["list"] {
  const rows = evaluate(list.rows, answers);
  if (!Array.isArray(rows)) throw new IntegrationError("answer-changed");

  const read = (expression: string | undefined, row: unknown) =>
    expression === undefined ? null : evaluateInRow(evaluate, expression, row);
  const titled = rows.flatMap((row) => {
    const title = textFrom(read(list.title, row));
    return title ? [{ title, row }] : [];
  });
  return {
    rows: titled.slice(0, maximumListRows).map(({ title, row }) => ({
      title,
      detail: textFrom(read(list.detail, row)) || null,
      progressPercent: percentFrom(read(list.progress, row), list.progressScale),
    })),
    remainingCount: Math.max(0, titled.length - maximumListRows),
  };
}

/** Rows can differ from each other, so one that does not fit is only missing that part. */
function evaluateInRow(evaluate: Evaluate, expression: string, row: unknown): unknown {
  try {
    return evaluate(expression, row);
  } catch (error) {
    if (error instanceof IntegrationError && error.reason === "answer-changed") return null;
    throw error;
  }
}

function required<Value>(value: Value | null): Value {
  if (value === null) throw new IntegrationError("answer-changed");
  return value;
}

/** Its unit says the scale, not a limit: a processor with many cores can be at 250%. */
const numberFrom = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

function textFrom(value: unknown) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (text.length <= maximumResultTextLength) return text;
  // An emoji takes two places, and half of one is not a character.
  return `${text.slice(0, maximumResultTextLength - 1).replace(/[\ud800-\udbff]$/, "")}…`;
}

function percentFrom(value: unknown, scale: List["progressScale"]) {
  const progress = numberFrom(value);
  if (progress === null) return null;
  return Math.min(100, Math.max(0, scale === "fraction" ? progress * 100 : progress));
}
