import { groupsOf, type Page } from "@varanda/contract";
import { type Offset, withItemMoved } from "../moved.ts";

/** Next to another of the same kind, or at the end of a Group. */
export type Place = { id: string; side: "before" | "after" | "end" };

export function withBlockMoved(page: Page, blockId: string, offset: Offset): Page {
  const { blocks } = page;
  const index = blocks.findIndex(hasId(blockId));
  if (!blocks[index + offset]) return page;
  return { ...page, blocks: withItemMoved(blocks, index, offset) };
}

/** Where a Block stands among the Blocks, or a Service in its Group, counting from one. */
export function placeOf(page: Page, id: string) {
  const index = page.blocks.findIndex(hasId(id));
  const block = page.blocks[index];
  if (block) return { name: block.name, place: index + 1 };
  for (const group of groupsOf(page)) {
    const place = group.services.findIndex(hasId(id)) + 1;
    const service = group.services[place - 1];
    if (service) return { name: service.name, place, group: group.name };
  }
  return undefined;
}

/** Past the edge of its Group, a Service goes on to the next or the previous one. */
export function withServiceMoved(page: Page, serviceId: string, offset: Offset): Page {
  const groups = groupsOf(page);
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

export function withBlockPlaced(page: Page, blockId: string, place: Place): Page {
  const { blocks } = page;
  const block = blocks.find(hasId(blockId));
  if (!block || place.id === blockId) return page;
  return { ...page, blocks: withItemPlaced(blocks.filter(isNot(blockId)), block, place) };
}

export function withServicePlaced(page: Page, serviceId: string, place: Place): Page {
  const service = groupsOf(page)
    .flatMap(({ services }) => services)
    .find(hasId(serviceId));
  if (!service || place.id === serviceId) return page;
  return {
    ...page,
    blocks: page.blocks.map((block) => {
      if (block.kind !== "group") return block;
      const services = block.services.filter(isNot(serviceId));
      if (place.side === "end" && place.id === block.id) services.push(service);
      return { ...block, services: withItemPlaced(services, service, place) };
    }),
  };
}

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
