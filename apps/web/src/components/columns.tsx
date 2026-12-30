import type { ComponentProps } from "react";
import { classes } from "./classes.ts";

type Props = ComponentProps<"div"> & {
  /**
   * At most, in a wide container. A narrower one shows fewer. Without a container around it,
   * everything stays in one column.
   */
  count: 2 | 3 | 4;
};

export const Columns = ({ count, className, ...props }: Props) => (
  <div {...props} data-count={count} className={classes("varanda-columns", className)} />
);
