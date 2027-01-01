import type { Service, ServiceContent, ServiceIntegration, ServiceSize } from "@varanda/contract";
import type { LastReport } from "../integrations/use-last-reports.ts";
import type { Shape } from "./service-grid.ts";

type Shaped = Pick<Service, "shownAs"> & {
  integration: (Pick<ServiceIntegration, "hiddenFigures"> & { hidesList?: boolean }) | null;
};

/** A Medium Banner without a row of its list is only as tall as its figures. */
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
  const figures = report.figures.filter((id) => !integration?.hiddenFigures.includes(id)).length;
  if (figures === 0) return "small";
  return figures > 2 ? "figures" : "few-figures";
}
