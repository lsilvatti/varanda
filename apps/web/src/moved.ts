export type Offset = -1 | 1;

export function withItemMoved<Item>(items: Item[], index: number, offset: Offset) {
  const moved = [...items];
  moved.splice(index + offset, 0, ...moved.splice(index, 1));
  return moved;
}
