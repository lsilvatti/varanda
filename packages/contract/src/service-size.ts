import type { ServiceIntegration } from "./integrations.ts";

/** How much of the grid of a Group a Banner takes. */
export const serviceSizes = ["small", "medium", "large", "wide"] as const;
export type ServiceSize = (typeof serviceSizes)[number];

/** What a Banner can show below its name. "unknown" when the definition is not at hand. */
export type ServiceContent = "none" | "figures" | "list" | "unknown";

type Definition = { figures: { id: string }[]; list?: unknown };

/** By what the Integration may answer, not by what it did. */
export function contentOf(
  integration: Pick<ServiceIntegration, "hiddenFigures" | "hidesList"> | null,
  definition: Definition | undefined,
): ServiceContent {
  if (!integration) return "none";
  if (!definition) return "unknown";
  if (definition.list && !integration.hidesList) return "list";
  const { hiddenFigures } = integration;
  return definition.figures.some(({ id }) => !hiddenFigures.includes(id)) ? "figures" : "none";
}

/** Without a list, the larger ones would be mostly empty. */
export function offeredSizes(content: ServiceContent): readonly ServiceSize[] {
  if (content === "none") return [];
  return content === "figures" ? ["small", "medium"] : serviceSizes;
}

const automaticSizes: Record<ServiceContent, ServiceSize> = {
  none: "small",
  figures: "medium",
  list: "large",
  unknown: "medium",
};

/**
 * Null is Automatic, the only one that an empty list makes smaller. One that no longer fits what
 * there is to show gives its place to another.
 */
export function shownSize(
  size: ServiceSize | null,
  content: ServiceContent,
  hasRows = true,
): ServiceSize {
  if (size && offeredSizes(content).includes(size)) return size;
  return content === "list" && !hasRows ? "medium" : automaticSizes[content];
}
