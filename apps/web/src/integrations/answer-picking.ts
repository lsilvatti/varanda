import {
  type IntegrationUnit,
  maximumExpressionLength,
  maximumIntegrationFigures,
} from "@varanda/contract";
import { type DefinitionDraft, newFigure } from "./definition-draft.ts";

/** From an answer to a value in it: the name of the route, then names of fields and places. */
export type Steps = readonly (string | number)[];

export type ListPart = "rows" | "title" | "detail" | "progress";

/** The expression field that what is chosen goes into. */
export type Target = { figure: string } | { part: ListPart };

export type Picked = {
  /** Left out when nothing changes. */
  values?: Partial<DefinitionDraft>;
  outcome:
    | { kind: "filled" }
    | { kind: "added"; name: string }
    | { kind: "listed"; rows: string }
    | { kind: "full" };
};

type Figure = DefinitionDraft["figures"][number];

/** JMESPath. A name that is not an identifier is written between quotes, as in JSON. */
export function expressionAt(steps: Steps): string {
  return steps.reduce<string>((path, step) => {
    if (typeof step === "number") return `${path}[${step}]`;
    const name = /^[a-z_][a-z0-9_]*$/i.test(step) ? step : JSON.stringify(step);
    return path ? `${path}.${name}` : name;
  }, "");
}

/** What a name is likely to mean. The Administrator can always choose another. */
export function suggestedUnit(name: string, value: unknown): IntegrationUnit {
  if (typeof value === "string" || typeof value === "boolean") return "text";
  if (typeof value !== "number") return "number";
  const words = name.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  if (/per.?sec|bps\b|speed|throughput/.test(words)) return "bytes-per-second";
  if (/bytes|size/.test(words)) return "bytes";
  if (/percent|pct/.test(words)) return "percentage";
  if (/second|duration|uptime/.test(words)) return "duration";
  if (/progress|ratio|fraction/.test(words)) {
    return value >= 0 && value <= 1 ? "fraction" : "percentage";
  }
  return "number";
}

/** The last name of the path, as words. Empty for an answer that is an array by itself. */
function describe(steps: Steps): string {
  const name = steps.slice(1).findLast((step) => typeof step === "string") ?? "";
  const words = name.replace(/[_-]+/g, " ").trim().slice(0, 100);
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** What is read as text has to be text, so anything else is turned into it. */
const asText = (expression: string, value: unknown) =>
  typeof value === "string" ? expression : `to_string(${expression})`;

function figurePicked(
  { figures }: DefinitionDraft,
  target: Target | undefined,
  expressionFor: (unit: IntegrationUnit) => string,
  suggestion: { description: string; unit: IntegrationUnit },
): Picked {
  const chosen = target && "figure" in target ? target.figure : undefined;
  const into =
    figures.find(({ id }) => id === chosen) ??
    // One still blank, as a new Integration starts with, would keep it from being saved.
    figures.find((figure) => figure.expression.trim() === "" && figure.description === "");

  if (!into && figures.length >= maximumIntegrationFigures) return { outcome: { kind: "full" } };

  const current = into ?? newFigure();
  const isNew = current.expression.trim() === "";
  const unit = isNew ? suggestion.unit : current.unit;
  const figure: Figure = {
    ...current,
    unit,
    description: current.description || suggestion.description,
    expression: expressionFor(unit).slice(0, maximumExpressionLength),
  };
  return {
    values: {
      figures: into
        ? figures.map((other) => (other === into ? figure : other))
        : [...figures, figure],
    },
    outcome:
      chosen !== undefined && into?.id === chosen
        ? { kind: "filled" }
        : { kind: "added", name: suggestion.description },
  };
}

/** A value of an answer, for the chosen figure or for a new one. */
export function valuePicked(
  draft: DefinitionDraft,
  target: Target | undefined,
  steps: Steps,
  value: unknown,
): Picked {
  const path = expressionAt(steps);
  return figurePicked(
    draft,
    target,
    // A boolean cannot be read as it is, by any unit.
    (unit) => (unit === "text" || typeof value === "boolean" ? asText(path, value) : path),
    {
      description: describe(steps),
      unit: suggestedUnit(String(steps.at(-1)), value),
    },
  );
}

/** How many items an array has. */
export function countPicked(
  draft: DefinitionDraft,
  target: Target | undefined,
  steps: Steps,
): Picked {
  const count = `length(${expressionAt(steps)})`;
  return figurePicked(draft, target, (unit) => (unit === "text" ? `to_string(${count})` : count), {
    description: describe(steps),
    unit: "number",
  });
}

export function listPicked({ list }: DefinitionDraft, steps: Steps): Picked {
  const rows = expressionAt(steps);
  return {
    values: { hasList: true, list: { ...list, rows } },
    outcome: { kind: "listed", rows },
  };
}

/** The way from a row of the list to a value in it. Undefined outside the rows. */
export function rowStepsOf({ hasList, list }: DefinitionDraft, steps: Steps): Steps | undefined {
  const rows = list.rows.trim();
  if (!hasList || !rows) return undefined;
  const at = steps.findIndex(
    (step, index) => typeof step === "number" && expressionAt(steps.slice(0, index)) === rows,
  );
  return at < 0 ? undefined : steps.slice(at + 1);
}

/** A value of a row, for one of the parts that are read in each. */
export function rowPartPicked(
  { list }: DefinitionDraft,
  part: Exclude<ListPart, "rows">,
  rowSteps: Steps,
  value: unknown,
): Picked {
  // The row itself, when the rows are plain values.
  const path = rowSteps.length === 0 ? "@" : expressionAt(rowSteps);
  const changes =
    part === "progress"
      ? {
          progress: path,
          progressScale: typeof value === "number" && value > 1 ? "percentage" : "fraction",
        }
      : { [part]: asText(path, value) };
  return {
    values: { list: { ...list, ...(changes as Partial<typeof list>) } },
    outcome: { kind: "filled" },
  };
}
