import { type Group, pageColumns } from "@varanda/contract";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { classes } from "../components/index.ts";
import { insideOf } from "./block-layout.ts";

type Props = ComponentProps<"section"> & {
  group: Group;
  /** The name, with whatever goes beside it. */
  heading: ReactNode;
};

/** A Group in its place on the Page. The children are the items of its list. */
export function GroupBlock({ group, heading, className, style, children, ...props }: Props) {
  const { id, name, columns } = group;
  return (
    <section
      {...props}
      aria-labelledby={headingId(id)}
      data-id={id}
      data-name={name}
      data-columns={columns}
      className={classes("varanda-group", className)}
      style={{ ...layoutOf(columns), ...style }}
    >
      {heading}
      <ul className="varanda-services">{children}</ul>
    </section>
  );
}

export const headingId = (groupId: string) => `group-${groupId}`;

/** On a medium screen a Group takes half of the width, or all of it when it is nearly that wide. */
function layoutOf(columns: number) {
  const isNearlyFull = columns >= pageColumns * 0.75;
  const wide = insideOf(columns);
  const medium = insideOf(isNearlyFull ? 6 : 3);
  return {
    "--wide-span": columns,
    "--wide-tiles": wide.tiles,
    "--wide-banner": wide.tilesPerBanner,
    "--medium-span": isNearlyFull ? 2 : 1,
    "--medium-tiles": medium.tiles,
    "--medium-banner": medium.tilesPerBanner,
  } as CSSProperties;
}
