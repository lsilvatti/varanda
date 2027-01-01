import { type Group, groupsOf, type Page } from "@varanda/contract";
import { useServiceSizes } from "../integrations/use-service-sizes.ts";
import { gridStyles } from "./service-grid.ts";

/** For each Service of a Group, its size and its place in the matrix. */
export function useServiceGrid(page: Page) {
  const sizes = useServiceSizes(groupsOf(page).flatMap(({ services }) => services));
  return ({ services, columns }: Group) => {
    const shown = services.map((service) => ({ service, size: sizes.sizeOf(service) }));
    const places = gridStyles(
      shown.map(({ service, size }) => (service.shownAs === "tile" ? "tile" : size)),
      columns,
    );
    return shown.map((one, index) => ({ ...one, place: places[index] }));
  };
}
