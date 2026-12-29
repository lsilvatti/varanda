import {
  type ComponentProps,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  useId,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { classes } from "./classes.ts";

type Tab = { id: string; label: string; content: ReactNode };

type Props = Omit<ComponentProps<"div">, "children"> & {
  /** What the tabs are parts of, read aloud before their names. */
  label: string;
  tabs: readonly [Tab, ...Tab[]];
  /** The open one, when something other than its name can open it too. Otherwise Tabs keeps it. */
  openId?: string;
  onOpenChange?: (id: string) => void;
};

/**
 * Parts of one form or window, of which one is shown. The others stay on the page, hidden, so that
 * they keep their state and still take part in the validation of their form.
 */
export function Tabs(allProps: Props) {
  const { label, tabs, openId: givenId, onOpenChange, className, ...props } = allProps;
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [ownId, setOwnId] = useState(tabs[0].id);
  const openId = givenId ?? ownId;
  function setOpenId(next: string) {
    setOwnId(next);
    onOpenChange?.(next);
  }
  const tabId = (name: string) => `${id}${name}-tab`;
  const panelId = (name: string) => `${id}${name}-panel`;

  function moveWithKey(event: KeyboardEvent, index: number) {
    const place = {
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (place === undefined || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    const next = tabs.at(place % tabs.length);
    if (!next) return;
    setOpenId(next.id);
    document.getElementById(tabId(next.id))?.focus();
  }

  // The browser leads to the first invalid field right after this event, but only to one in sight.
  // Its tab must therefore be open before the event ends.
  function openInvalid({ target }: FormEvent) {
    if (target !== root.current?.querySelector(":invalid:not(fieldset)")) return;
    const panel = (target as Element).closest('[role="tabpanel"]');
    const invalid = tabs.find((tab) => panelId(tab.id) === panel?.id);
    if (invalid) flushSync(() => setOpenId(invalid.id));
  }

  return (
    <div
      {...props}
      ref={root}
      className={classes("varanda-tabs", className)}
      onInvalidCapture={openInvalid}
    >
      <div role="tablist" aria-label={label} className="varanda-tab-list">
        {tabs.map((tab, index) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={tabId(tab.id)}
            aria-selected={tab.id === openId}
            aria-controls={panelId(tab.id)}
            tabIndex={tab.id === openId ? 0 : -1}
            className="varanda-tab"
            onClick={() => setOpenId(tab.id)}
            onKeyDown={(event) => moveWithKey(event, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={panelId(tab.id)}
          aria-labelledby={tabId(tab.id)}
          hidden={tab.id !== openId}
          className="varanda-tab-panel"
        >
          {tab.content}
        </div>
      ))}
    </div>
  );
}
