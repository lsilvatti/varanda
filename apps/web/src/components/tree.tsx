import { type ComponentProps, type KeyboardEvent, useId, useState } from "react";
import { classes } from "./classes.ts";
import { Icon } from "./icon.tsx";

export type TreeNode = {
  /** Unlike any other in the tree. */
  id: string;
  label: string;
  /** Shown after the label, and read with it. */
  value?: string;
  /** Says what else there is to know about it, after the value. */
  mark?: string | undefined;
  /** A branch has them. They are asked for only once it is open. */
  children?: (() => TreeNode[]) | undefined;
  /**
   * What clicking it, or Enter or Space, does. A branch without it opens and closes instead, and one
   * with it is opened and closed by the arrow keys and by its arrow.
   */
  onActivate?: (() => void) | undefined;
};

type Props = Omit<ComponentProps<"ul">, "children"> & {
  /** What the tree is of, read aloud before its items. */
  label: string;
  nodes: readonly TreeNode[];
};

/**
 * Nested items, of which only one is in the order of Tab. The arrow keys, Home and End move between
 * them, and open and close the branches. The first one starts open.
 */
export function Tree({ label, nodes, className, ...props }: Props) {
  const id = useId();
  const [open, setOpen] = useState(() => new Set(nodes.slice(0, 1).map((node) => node.id)));
  const [currentId, setCurrentId] = useState<string>();

  function toggle(node: TreeNode, isOpen = !open.has(node.id)) {
    setOpen((current) => {
      const next = new Set(current);
      if (isOpen) next.add(node.id);
      else next.delete(node.id);
      return next;
    });
  }

  function activate(node: TreeNode) {
    if (node.onActivate) node.onActivate();
    else if (node.children) toggle(node);
  }

  function handleKey(event: KeyboardEvent<HTMLLIElement>, node: TreeNode) {
    // Only for the item with the focus, not also for those around it.
    if (event.target !== event.currentTarget) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const item = event.currentTarget;
    const items = [...(item.closest('[role="tree"]')?.querySelectorAll("[role=treeitem]") ?? [])];
    const at = items.indexOf(item);
    const isOpen = open.has(node.id);
    const go = (next: Element | null | undefined) => (next as HTMLElement | null)?.focus();
    const actions: Record<string, () => void> = {
      ArrowDown: () => go(items[at + 1]),
      ArrowUp: () => go(items[at - 1]),
      Home: () => go(items[0]),
      End: () => go(items.at(-1)),
      ArrowRight: () => {
        if (!node.children) return;
        if (isOpen) go(item.querySelector("[role=treeitem]"));
        else toggle(node, true);
      },
      ArrowLeft: () => {
        if (node.children && isOpen) toggle(node, false);
        else go(item.parentElement?.closest("[role=treeitem]"));
      },
      Enter: () => activate(node),
      " ": () => activate(node),
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  }

  // The one that had the focus may be gone, with its branch closed or with other nodes.
  const [first] = nodes;
  const tabStop =
    currentId !== undefined && isShown(nodes, open, currentId) ? currentId : first?.id;

  function itemsOf(list: readonly TreeNode[]) {
    return list.map((node) => {
      const isOpen = open.has(node.id);
      // Without spaces, which would make several ids of one in aria-labelledby.
      const nameId = `${id}${node.id.replace(/[\s_]/g, (space) => `_${space.charCodeAt(0)}_`)}`;
      return (
        <li
          key={node.id}
          role="treeitem"
          aria-labelledby={nameId}
          aria-expanded={node.children ? isOpen : undefined}
          tabIndex={node.id === tabStop ? 0 : -1}
          className="varanda-tree-item"
          onFocus={({ target, currentTarget }) => {
            if (target === currentTarget) setCurrentId(node.id);
          }}
          onKeyDown={(event) => handleKey(event, node)}
        >
          {/* The keys are handled by the item, which has the focus. */}
          {/* biome-ignore lint/a11y/useKeyWithClickEvents: the item around it takes the keys */}
          {/* biome-ignore lint/a11y/noStaticElementInteractions: the item around it has the role */}
          <div
            className="varanda-tree-row"
            onClick={(event) => {
              (event.currentTarget.parentElement as HTMLElement).focus();
              activate(node);
            }}
          >
            {/* For a pointer: the only way to open a branch that activates, besides the keys. */}
            <span
              aria-hidden="true"
              className="varanda-tree-toggle"
              onClick={(event) => {
                if (!node.children) return;
                event.stopPropagation();
                toggle(node);
              }}
            >
              {node.children && <Icon name={isOpen ? "down" : "right"} />}
            </span>
            <span id={nameId} className="varanda-tree-name">
              <span className="varanda-tree-label">{node.label}</span>{" "}
              {node.value !== undefined && <span className="varanda-tree-value">{node.value}</span>}
              {node.mark && <span className="varanda-tree-mark"> {node.mark}</span>}
            </span>
          </div>
          {node.children && isOpen && (
            // biome-ignore lint/a11y/useSemanticElements: the group of a tree, not of a form
            <ul role="group">{itemsOf(node.children())}</ul>
          )}
        </li>
      );
    });
  }

  return (
    // biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: a list is what a tree is made of
    <ul {...props} role="tree" aria-label={label} className={classes("varanda-tree", className)}>
      {itemsOf(nodes)}
    </ul>
  );
}

/** Whether an item is on screen: at this level, or below a branch that is open. */
const isShown = (nodes: readonly TreeNode[], open: ReadonlySet<string>, id: string): boolean =>
  nodes.some(
    (node) =>
      node.id === id ||
      (node.children !== undefined && open.has(node.id) && isShown(node.children(), open, id)),
  );
