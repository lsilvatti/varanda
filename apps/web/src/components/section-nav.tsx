import type { ComponentProps, MouseEvent } from "react";
import { classes } from "./classes.ts";

export type SectionLink = { id: string; label: string };

type Props = Omit<ComponentProps<"nav">, "children"> & {
  label: string;
  sections: readonly SectionLink[];
};

/** A horizontal strip of links to the sections below it, shown only on wide screens. */
export function SectionNav({ label, sections, className, ...props }: Props) {
  function jump(event: MouseEvent<HTMLAnchorElement>, id: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView?.({ block: "start" });
    target.focus({ preventScroll: true });
  }

  return (
    <nav aria-label={label} {...props} className={classes("varanda-section-nav", className)}>
      <ul>
        {sections.map(({ id, label: name }) => (
          <li key={id}>
            <a href={`#${id}`} onClick={(event) => jump(event, id)}>
              {name}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
