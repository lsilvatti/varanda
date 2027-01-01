import type { ComponentProps, MouseEvent } from "react";
import { Link } from "react-router";
import { classes } from "./classes.ts";
import { Icon, type IconName } from "./icon.tsx";
import { isForNewTab } from "./new-tab.ts";

type MenuLink<Id extends string> = {
  id: Id;
  label: string;
  to: string;
  icon?: IconName | undefined;
  group?: string | undefined;
  mark?: string | undefined;
};

type Props<Id extends string> = Omit<ComponentProps<"nav">, "children"> & {
  label: string;
  /** A `mark` sets a link apart from the others: seen as a dot, and read after its name. */
  links: MenuLink<Id>[];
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

  const groups: { heading: string | undefined; items: MenuLink<Id>[] }[] = [];
  for (const link of links) {
    const last = groups.at(-1);
    if (last && last.heading === link.group) last.items.push(link);
    else groups.push({ heading: link.group, items: [link] });
  }

  const renderList = (items: MenuLink<Id>[]) => (
    <ul>
      {items.map(({ id, label: name, to, icon, mark }) => (
        <li key={id}>
          <Link
            to={to}
            aria-current={id === openId ? "page" : undefined}
            onClick={(event) => open(event, id)}
          >
            {icon && <Icon name={icon} className="varanda-side-menu-icon" />}
            <span className="varanda-side-menu-label">{name}</span>
            {mark && (
              <>
                {" "}
                <span className="varanda-side-menu-mark">
                  <span className="sr-only">({mark})</span>
                </span>
              </>
            )}
            <Icon name="right" className="varanda-side-menu-arrow" />
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <nav {...others} aria-label={label} className={classes("varanda-side-menu", className)}>
      {groups.length === 1 && !groups[0]?.heading
        ? renderList(links)
        : groups.map((group, index) => (
            <div key={group.heading ?? index} className="varanda-side-menu-group">
              {group.heading && <p className="varanda-side-menu-heading">{group.heading}</p>}
              {renderList(group.items)}
            </div>
          ))}
    </nav>
  );
}
