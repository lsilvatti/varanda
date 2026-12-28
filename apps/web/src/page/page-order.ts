import type { Page, PageOrder } from "@varanda/contract";
import { type Offset, withItemMoved } from "../moved.ts";

/** Next to another of the same kind, or at the end of a Group. */
export type Place = { id: string; side: "before" | "after" | "end" };

export function withGroupMoved(page: Page, groupId: string, offset: Offset): Page {
  const { groups } = page;
  const index = groups.findIndex(({ id }) => id === groupId);
  if (!groups[index + offset]) return page;
  return { ...page, groups: withItemMoved(groups, index, offset) };
}

/** Past the edge of its Group, a Service goes on to the Group beside it. */
export function withServiceMoved(page: Page, serviceId: string, offset: Offset): Page {
  const { groups } = page;
  const groupIndex = groups.findIndex(({ services }) => services.some(hasId(serviceId)));
  const services = groups[groupIndex]?.services ?? [];
  const beside = services[services.findIndex(hasId(serviceId)) + offset];
  if (beside) {
    return withServicePlaced(page, serviceId, sideOf(beside.id, offset));
  }
  const nextGroup = groups[groupIndex + offset];
  if (!nextGroup) return page;
  const first = nextGroup.services[0];
  return withServicePlaced(
    page,
    serviceId,
    offset === 1 && first ? { id: first.id, side: "before" } : { id: nextGroup.id, side: "end" },
  );
}

export function withGroupPlaced(page: Page, groupId: string, place: Place): Page {
  const { groups } = page;
  const group = groups.find(hasId(groupId));
  if (!group || place.id === groupId) return page;
  return { ...page, groups: withItemPlaced(groups.filter(isNot(groupId)), group, place) };
}

export function withServicePlaced(page: Page, serviceId: string, place: Place): Page {
  const { groups } = page;
  const service = groups.flatMap(({ services }) => services).find(hasId(serviceId));
  if (!service || place.id === serviceId) return page;
  return {
    ...page,
    groups: groups.map((group) => {
      const services = group.services.filter(isNot(serviceId));
      if (place.side === "end" && place.id === group.id) services.push(service);
      return { ...group, services: withItemPlaced(services, service, place) };
    }),
  };
}

export const orderOf = (page: Page): PageOrder => ({
  groups: page.groups.map(({ id, services }) => ({ id, services: services.map(({ id }) => id) })),
});

const hasId = (wanted: string) => (item: { id: string }) => item.id === wanted;
const isNot = (unwanted: string) => (item: { id: string }) => item.id !== unwanted;

const sideOf = (id: string, offset: Offset): Place => ({
  id,
  side: offset === 1 ? "after" : "before",
});

/** Changes nothing when the place is not among these items. */
const withItemPlaced = <Item extends { id: string }>(items: Item[], item: Item, place: Place) =>
  items.flatMap((other) => {
    if (other.id !== place.id || place.side === "end") return [other];
    return place.side === "before" ? [item, other] : [other, item];
  });
