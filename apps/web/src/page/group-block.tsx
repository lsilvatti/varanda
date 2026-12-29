import { type Group, pageColumns } from "@varanda/contract";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { classes } from "../components/index.ts";
import type { GroupSurface } from "../surface/use-surfaces.ts";
import { insideOf } from "./block-layout.ts";

type Props = ComponentProps<"section"> & {
  group: Group;
  surface: GroupSurface;
  /** The name, with whatever goes beside it. */
  heading: ReactNode;
};

/** A Group in its place on the Page. The children are the items of its list. */
export function GroupBlock(props: Props) {
  const { group, surface, heading, className, style, children, ...others } = props;
  const { id, name, columns } = group;
  const nameInk = { "--group-ink": surface.nameInk } as CSSProperties;
  return (
    <section
      {...others}
      aria-labelledby={headingId(id)}
      data-id={id}
      data-name={name}
      data-columns={columns}
      data-has-background={surface.background !== null || undefined}
      data-has-bare-name={!group.hasNameBackground || undefined}
      className={classes("varanda-group", className)}
      style={{ ...layoutOf(columns), ...nameInk, ...style }}
    >
      {surface.background && (
        <div
          aria-hidden="true"
          className="varanda-group-background varanda-surface"
          style={surface.background}
        />
      )}
      {heading}
      <ul className="varanda-services">{children}</ul>
    </section>
  );
}

export const headingId = (groupId: string) => `group-${groupId}`;

/** The wider the columns, the more Tiles they hold, so that a Tile keeps its size. */
const tilesPerColumn = { "": 1, "-1": 1.5, "-2": 2, "-3": 3 };

/** On a medium screen a Group takes half of the width, or all of it when it is nearly that wide. */
function layoutOf(columns: number) {
  const isNearlyFull = columns >= pageColumns * 0.75;
  const medium = insideOf(isNearlyFull ? 6 : 3);
  const wide = Object.entries(tilesPerColumn).flatMap(([suffix, tilesPerColumn]) => {
    const { tiles, tilesPerBanner } = insideOf(columns, tilesPerColumn);
    return [
      [`--wide-tiles${suffix}`, tiles],
      [`--wide-banner${suffix}`, tilesPerBanner],
    ];
  });
  return {
    "--wide-span": columns,
    "--medium-span": isNearlyFull ? 2 : 1,
    "--medium-tiles": medium.tiles,
    "--medium-banner": medium.tilesPerBanner,
    ...Object.fromEntries(wide),
  } as CSSProperties;
}
