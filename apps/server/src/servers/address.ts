/** Whether both lead to the same program, so that what one may know the other may too. */
export const isSameOrigin = (one: string, other: string) =>
  new URL(one).origin === new URL(other).origin;
