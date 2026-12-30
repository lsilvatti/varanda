import type { ComponentProps } from "react";
import { classes } from "./classes.ts";

/** Named things with actions for each. */
export const ItemList = ({ className, ...props }: ComponentProps<"ol">) => (
  <ol {...props} className={classes("varanda-list", className)} />
);

type RowProps = ComponentProps<"li"> & {
  name: string;
  /** Leave out when the order means nothing. */
  position?: number;
  /** For a single small button, which then stays beside the name on a phone too. */
  keepsOneLine?: boolean;
};

/** On a phone, the name takes a line of its own and the buttons go below it. */
export const ItemRow = ({
  name,
  position,
  keepsOneLine = false,
  className,
  children,
  ...props
}: RowProps) => (
  <li
    {...props}
    data-one-line={keepsOneLine || undefined}
    className={classes("varanda-list-row", className)}
  >
    <span className="varanda-list-name">
      {position !== undefined && (
        <span aria-hidden="true" className="mr-4 text-muted tabular-nums">
          {position}
        </span>
      )}
      {name}
    </span>
    {children}
  </li>
);
