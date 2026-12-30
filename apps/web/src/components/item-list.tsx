import type { ComponentProps, ReactNode } from "react";
import { classes } from "./classes.ts";

/** Named things with actions for each. */
export const ItemList = ({ className, ...props }: ComponentProps<"ol">) => (
  <ol {...props} className={classes("varanda-list", className)} />
);

type RowProps = ComponentProps<"li"> & {
  name: string;
  /** Secondary line shown below the name, such as what a network range covers. */
  detail?: ReactNode;
  /** Short status beside the name, such as when an item is not saved yet. */
  note?: ReactNode;
  /** Leave out when the order means nothing. */
  position?: number;
  /** For a single small button, which then stays beside the name on a phone too. */
  keepsOneLine?: boolean;
};

/** On a phone, the name takes a line of its own and the buttons go below it. */
export const ItemRow = ({
  name,
  detail,
  note,
  position,
  keepsOneLine = false,
  className,
  children,
  ...props
}: RowProps) => {
  const label = (
    <>
      {position !== undefined && (
        <span aria-hidden="true" className="mr-4 text-muted tabular-nums">
          {position}
        </span>
      )}
      {name}
    </>
  );

  return (
    <li
      {...props}
      data-one-line={keepsOneLine || undefined}
      className={classes("varanda-list-row", className)}
    >
      <span className="varanda-list-name">
        {note ? (
          <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <span className="min-w-0">{label}</span>
            <span className="font-normal text-muted text-sm">{note}</span>
          </span>
        ) : (
          label
        )}
        {detail && <span className="block font-normal text-muted text-sm">{detail}</span>}
      </span>
      {children}
    </li>
  );
};
