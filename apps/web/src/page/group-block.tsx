import type { Group } from "@varanda/contract";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { classes } from "../components/index.ts";
import type { GroupSurface } from "../surface/use-surfaces.ts";
import { BlockContent } from "./block-content.tsx";
import { blockStyle, headingId } from "./block-layout.ts";

type Props = ComponentProps<"section"> & {
  group: Group;
  surface: GroupSurface;
  /** The name, with whatever goes beside it. */
  heading: ReactNode;
  /** Shows only the heading. Undefined for one that cannot be collapsed. */
  isCollapsed?: boolean | undefined;
};

/** A Group in its place on the Page. The children are the items of its list. */
export function GroupBlock(props: Props) {
  const { group, surface, heading, isCollapsed, className, style, children, ...others } = props;
  const { id, name, columns } = group;
  const nameInk = { "--group-ink": surface.nameInk } as CSSProperties;
  return (
    <section
      {...others}
      aria-labelledby={headingId(id)}
      data-id={id}
      data-name={name}
      data-columns={columns}
      data-collapsed={isCollapsed || undefined}
      data-has-background={surface.background !== null || undefined}
      data-has-bare-name={!group.hasNameBackground || undefined}
      className={classes("varanda-block varanda-group", className)}
      style={{ ...blockStyle(columns), ...nameInk, ...style }}
    >
      {surface.background && (
        <div
          aria-hidden="true"
          className="varanda-group-background varanda-surface"
          style={surface.background}
        />
      )}
      {heading}
      <BlockContent isCollapsed={isCollapsed}>
        <ul className="varanda-services">{children}</ul>
      </BlockContent>
    </section>
  );
}
