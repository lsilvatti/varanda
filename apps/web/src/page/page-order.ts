import type { Page, PageOrder } from "@varanda/contract";

export type Offset = -1 | 1;

export function withGroupMoved(page: Page, groupId: string, offset: Offset): PageOrder {
  const { groups } = orderOf(page);
  const index = groups.findIndex(({ id }) => id === groupId);
  return { groups: withItemMoved(groups, index, offset) };
}

export function withServiceMoved(page: Page, serviceId: string, offset: Offset): PageOrder {
  return {
    groups: orderOf(page).groups.map(({ id, services }) => {
      const index = services.indexOf(serviceId);
      return { id, services: index === -1 ? services : withItemMoved(services, index, offset) };
    }),
  };
}

const orderOf = (page: Page): PageOrder => ({
  groups: page.groups.map(({ id, services }) => ({ id, services: services.map(({ id }) => id) })),
});

function withItemMoved<Item>(items: Item[], index: number, offset: Offset) {
  const moved = [...items];
  moved.splice(index + offset, 0, ...moved.splice(index, 1));
  return moved;
}
