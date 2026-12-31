import {
  type CustomIntegration,
  fieldsInRoute,
  type IntegrationUnit,
  integrationDefinitionSchema,
  integrationFormat,
  type LocalizedText,
  parseCustomIntegration,
} from "@varanda/contract";
import { newId } from "../page/page-changes.ts";

type FigureDraft = CustomIntegration["figures"][number];
/** The key tells rows apart while their name changes. It is not saved. */
type RouteDraft = { key: string; name: string; path: string };
type ExtraFieldDraft = {
  key: string;
  name: string;
  label: LocalizedText;
  help: LocalizedText;
  default: string;
};

/**
 * A definition as its form holds it, and everything that Undo takes back. What another choice hides
 * stays in it, so that choosing back brings it back.
 */
export type DefinitionDraft = {
  name: string;
  key: {
    kind: CustomIntegration["key"]["kind"];
    headerName: string;
    pattern: string;
    parameterName: string;
  };
  extraFields: ExtraFieldDraft[];
  routes: RouteDraft[];
  figures: FigureDraft[];
  hasList: boolean;
  list: {
    rows: string;
    title: string;
    detail: string;
    progress: string;
    progressScale: "fraction" | "percentage";
  };
};

const usualKey = { headerName: "Authorization", pattern: "Bearer {key}", parameterName: "" };
const emptyList: DefinitionDraft["list"] = {
  rows: "",
  title: "",
  detail: "",
  progress: "",
  progressScale: "fraction",
};

/** Expressions find the answer by the name of its route, so a new one always has a name. */
export function newRoute(others: { name: string }[]): RouteDraft {
  let number = 1;
  const name = () => (number === 1 ? "data" : `data${number}`);
  while (others.some((other) => other.name === name())) number += 1;
  return { key: newId(), name: name(), path: "" };
}

export const newExtraField = (): ExtraFieldDraft => ({
  key: newId(),
  name: "",
  label: "",
  help: "",
  default: "",
});

/** The identifier stays for as long as the figure exists, so that hiding it on a Service lasts. */
export const newFigure = (): FigureDraft => ({
  id: newId(),
  description: "",
  expression: "",
  unit: "number" satisfies IntegrationUnit,
});

export const newDraft = (): DefinitionDraft => ({
  name: "",
  key: { kind: "none", ...usualKey },
  extraFields: [],
  routes: [newRoute([])],
  figures: [newFigure()],
  hasList: false,
  list: emptyList,
});

export function draftOf(definition: CustomIntegration): DefinitionDraft {
  const { name, key, extraFields, routes, figures, list } = definition;
  return {
    name,
    key: {
      ...usualKey,
      kind: key.kind,
      ...(key.kind === "header" && { headerName: key.name, pattern: key.pattern }),
      ...(key.kind === "query" && { parameterName: key.name }),
    },
    extraFields: extraFields.map((field) => ({ ...newExtraField(), ...field })),
    routes: routes.map((route) => ({ key: newId(), ...route })),
    figures,
    hasList: list !== undefined,
    list: { ...emptyList, ...list },
  };
}

function keyOf({ kind, headerName, pattern, parameterName }: DefinitionDraft["key"]) {
  if (kind === "header") return { kind, name: headerName, pattern };
  if (kind === "query") return { kind, name: parameterName };
  return { kind };
}

/** What is saved of a draft, as it was typed. */
function contentOf({ name, key, extraFields, routes, figures, hasList, list }: DefinitionDraft) {
  const { rows, title, detail, progress, progressScale } = list;
  return {
    integrationFormat,
    name,
    key: keyOf(key),
    extraFields: extraFields.map((field) => ({
      name: field.name,
      label: field.label,
      ...(!isBlank(field.help) && { help: field.help }),
      ...(!isBlank(field.default) && { default: field.default }),
    })),
    routes: routes.map(({ name, path }) => ({ name, path })),
    figures,
    ...(hasList && {
      list: {
        rows,
        title,
        ...(!isBlank(detail) && { detail }),
        ...(!isBlank(progress) && { progress, progressScale }),
      },
    }),
  };
}

const isBlank = (text: LocalizedText) => typeof text === "string" && text.trim() === "";

const isSame = (one: unknown, other: unknown) => JSON.stringify(one) === JSON.stringify(other);

/** Whether saving either one would save the same. */
export const isSameDefinition = (one: DefinitionDraft, other: DefinitionDraft) =>
  isSame(contentOf(one), contentOf(other));

/** Undefined while a field is wrong, and also when there is neither a figure nor a list. */
export function definitionOf(draft: DefinitionDraft, origin: CustomIntegration["origin"]) {
  const parsed = parseCustomIntegration({ ...contentOf(draft), origin });
  return "content" in parsed ? parsed.content : undefined;
}

export type Problem =
  | "name"
  | "headerName"
  | "pattern"
  | "parameterName"
  | "identifier"
  | "repeatedName"
  | "label"
  | "path"
  | "unknownField"
  | "description"
  | "expression";

/** By where the contract finds it. The rest is kept right by the form itself, as lengths are. */
const problemsByPlace: [RegExp, Problem][] = [
  [/^name$/, "name"],
  [/^key\.pattern$/, "pattern"],
  [/^(?:extraFields|routes)\.\d+\.name$/, "identifier"],
  [/^extraFields\.\d+\.label$/, "label"],
  [/^routes\.\d+\.path$/, "path"],
  [/^figures\.\d+\.description$/, "description"],
  [/^(?:figures\.\d+\.expression|list\.\w+)$/, "expression"],
];

/** What is wrong with each field, by its place in the definition, such as "routes.0.path". */
export function problemsOf(draft: DefinitionDraft): ReadonlyMap<string, Problem> {
  const problems = new Map<string, Problem>();
  const content = contentOf(draft);

  // These two are about several parts, so the contract does not say which one is wrong.
  for (const part of ["extraFields", "routes"] as const) {
    const names = content[part].map(({ name }) => name);
    names.forEach((name, index) => {
      if (names.indexOf(name) < index) problems.set(`${part}.${index}.name`, "repeatedName");
    });
  }
  content.routes.forEach(({ path }, index) => {
    const isKnown = (name: string) => content.extraFields.some((field) => field.name === name);
    if (!fieldsInRoute(path).every(isKnown)) problems.set(`routes.${index}.path`, "unknownField");
  });

  const { error } = integrationDefinitionSchema.safeParse({ ...content, origin: "created" });
  for (const { path } of error?.issues ?? []) {
    const place = path.join(".");
    const problem =
      place === "key.name"
        ? draft.key.kind === "header"
          ? "headerName"
          : "parameterName"
        : problemsByPlace.find(([pattern]) => pattern.test(place))?.[1];
    if (problem) problems.set(place, problem);
  }
  return problems;
}

/**
 * The parts of a draft that a test needs. A figure or list still being written is left out, so that
 * the answers can be seen before anything is read from them.
 */
export function testedPartsOf(draft: DefinitionDraft, nameOfFigure: (index: number) => string) {
  const problems = problemsOf(draft);
  const { key, extraFields, routes, figures, list } = contentOf(draft);
  const isListReady = ![...problems.keys()].some((place) => place.startsWith("list."));
  return {
    key,
    extraFields,
    routes,
    figures: figures.flatMap((figure, index) => {
      if (problems.has(`figures.${index}.expression`)) return [];
      const isNamed = !problems.has(`figures.${index}.description`);
      return [isNamed ? figure : { ...figure, description: nameOfFigure(index) }];
    }),
    list: isListReady ? list : undefined,
  };
}

const partsOfServices = ["routes", "key", "extraFields"] as const;

/** What an edit does to the Services that use the Integration, by the rules of the server. */
export type Impact = {
  changed: (typeof partsOfServices)[number][];
  /** `needed` for the first time, or `unused` from now on. */
  storedKeys: "kept" | "forgotten" | "needed" | "unused";
};

export function impactOf(before: CustomIntegration, after: CustomIntegration): Impact {
  const changed = partsOfServices.filter((part) => !isSame(before[part], after[part]));
  const hadKey = before.key.kind !== "none";
  const hasKey = after.key.kind !== "none";
  const isSentAlike = !changed.includes("routes") && !changed.includes("key");
  if (isSentAlike || (!hadKey && !hasKey)) return { changed, storedKeys: "kept" };
  if (!hadKey) return { changed, storedKeys: "needed" };
  return { changed, storedKeys: hasKey ? "forgotten" : "unused" };
}
