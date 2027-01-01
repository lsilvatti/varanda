import type { Service, ServiceContent, ServiceIntegration, ServiceSize } from "@varanda/contract";
import type { LastReport } from "../integrations/use-last-reports.ts";
import type { Shape } from "./service-grid.ts";

type Shaped = Pick<Service, "shownAs"> & {
  integration: (Pick<ServiceIntegration, "hiddenFigures"> & { hidesList?: boolean }) | null;
};

/** A Medium Banner without a list to show is only as tall as its figures. */
export function shapeOf(
  { shownAs, integration }: Shaped,
  size: ServiceSize,
  content: ServiceContent,
  report: LastReport | undefined,
): Shape {
  if (shownAs === "tile") return "tile";
  if (size !== "medium") return size;
  if (!report) return content === "figures" ? "figures" : "medium";
  if (report.hasRows && !integration?.hidesList) return "medium";
  const hasFigures = report.figures.some((id) => !integration?.hiddenFigures.includes(id));
  return hasFigures ? "figures" : "small";
}
