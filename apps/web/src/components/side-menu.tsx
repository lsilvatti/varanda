import type { ComponentProps, MouseEvent } from "react";
import { Link } from "react-router";
import { classes } from "./classes.ts";
import { Icon } from "./icon.tsx";
import { isForNewTab } from "./new-tab.ts";

type Props<Id extends string> = Omit<ComponentProps<"nav">, "children"> & {
  label: string;
  /** A `mark` sets a link apart from the others: seen as a dot, and read after its name. */
  links: { id: Id; label: string; to: string; mark?: string | undefined }[];
  openId: Id | undefined;
  onOpen: (id: Id) => void;
};

/** Links to the parts of a screen, of which one is shown. Each part has an address of its own. */
export function SideMenu<Id extends string>(props: Props<Id>) {
  const { label, links, openId, onOpen, className, ...others } = props;

  function open(event: MouseEvent, id: Id) {
    if (isForNewTab(event)) return;
    event.preventDefault();
    onOpen(id);
  }

  return (
    <nav {...others} aria-label={label} className={classes("varanda-side-menu", className)}>
      <ul>
        {links.map(({ id, label: name, to, mark }) => (
          <li key={id}>
            <Link
              to={to}
              aria-current={id === openId ? "page" : undefined}
              onClick={(event) => open(event, id)}
            >
              <span>{name}</span>
              {mark && (
                <>
                  {" "}
                  <span className="varanda-side-menu-mark">
                    <span className="sr-only">({mark})</span>
                  </span>
                </>
              )}
              <Icon name="right" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
