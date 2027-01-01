import {
  type ReactNode,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { Button, Icon, Title } from "../components/index.ts";
import { settlingWith } from "../use-history.ts";
import { IsComplaining } from "./checked-fields.tsx";

type Props = {
  title: string;
  /** What is being edited, or nothing when it is the Page as a whole. */
  subjectId?: string | undefined;
  /** Whether something in it is missing or wrong. */
  isIncomplete?: boolean;
  /** Raised to point out what is missing. */
  complaints: number;
  onComplain: () => void;
  /** For something new, which starts with its name. */
  startsInField: boolean;
  /** Whether no panel was there before it. Going on to something else must not look like opening. */
  opens: boolean;
  onSettle: () => void;
  onClose: () => void;
  /** Optional footer kept in sight at the bottom of the panel (e.g. Delete + Done). */
  footer?: ReactNode;
  children: ReactNode;
};

/** Beside what is being edited and never over it. Below it on a phone. Give it a key per subject. */
export function EditorPanel(props: Props) {
  const { title, subjectId, isIncomplete, complaints, startsInField, opens, footer, children } =
    props;
  const { onComplain, onSettle, onClose } = props;
  const { t } = useTranslation();
  const form = useRef<HTMLFormElement>(null);
  const [opener] = useState(() => document.activeElement);
  const [side, setSide] = useState<"left" | "right">("right");
  const otherSide = side === "right" ? "left" : "right";
  const moveLabel = t(`actions.movePanel.${otherSide}`);

  // Only when it opens: moving while the Block changes would take the field away from the hand.
  useLayoutEffect(() => {
    const subject = subjectId && document.querySelector(`[data-id="${subjectId}"]`);
    if (!subject) return;
    subject.scrollIntoView({ block: isPhone() ? "start" : "nearest" });
    const { left, width } = subject.getBoundingClientRect();
    const isOnTheRight = left + width / 2 > document.documentElement.clientWidth / 2 + 1;
    setSide(isOnTheRight ? "left" : "right");
  }, [subjectId]);

  useEffect(() => {
    // Not a choice above the name, which already has a usual answer.
    const field =
      startsInField && form.current?.querySelector<HTMLElement>('input:not([type="radio"])');
    (field || form.current)?.focus({ preventScroll: true });
  }, [startsInField]);

  useEffect(
    () => () => {
      // Unless it went elsewhere, such as to the next one being edited. A click on empty space
      // leaves it on what holds the Page.
      const isFocusLost = document.activeElement?.matches("body, main");
      if (isFocusLost && opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    },
    [opener],
  );

  useEffect(() => {
    if (complaints === 0) return;
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [complaints]);

  const onKeyDown = useEffectEvent(({ key }: KeyboardEvent) => {
    if (key !== "Escape") return;
    // Let an open modal dialog (such as the catalog) handle Escape on its own.
    if (document.querySelector("dialog[open]")) return;
    onClose();
  });
  useEffect(() => {
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const onClickOnEmptySpace = useEffectEvent(onClose);
  useEffect(() => {
    // A click also follows a drag, a pulled width or selected text, on what holds both ends.
    // So it counts only when the press started on empty space and did not move away.
    let start: { x: number; y: number } | undefined;
    const events = new AbortController();
    const { signal } = events;
    window.addEventListener(
      "pointerdown",
      ({ button, clientX, clientY, target }) => {
        start = button === 0 && isEmptySpace(target) ? { x: clientX, y: clientY } : undefined;
      },
      { signal },
    );
    // Not on "pointerup": on touch a click follows it, and would land on whatever moved there.
    window.addEventListener(
      "click",
      ({ clientX, clientY }) => {
        if (start && Math.hypot(clientX - start.x, clientY - start.y) <= stillness) {
          onClickOnEmptySpace();
        }
        start = undefined;
      },
      { signal },
    );
    return () => events.abort();
  }, []);

  return (
    <form
      ref={form}
      tabIndex={-1}
      // Each field shows its own error, in the language of Varanda.
      noValidate
      aria-label={title}
      data-side={side}
      data-opens={opens || undefined}
      className="varanda-editor-panel"
      {...settlingWith(onSettle)}
      onSubmit={(event) => {
        event.preventDefault();
        if (isIncomplete) onComplain();
        else onClose();
      }}
    >
      <div className="flex flex-none items-center justify-between gap-2 border-b border-line px-5 py-3">
        <Title as="h2" className="min-w-0 truncate">
          {title}
        </Title>
        <div className="flex flex-none gap-1">
          {/* On a phone it spans the whole width. */}
          <Button
            shape="square"
            variant="quiet"
            className="max-sm:hidden"
            aria-label={moveLabel}
            title={moveLabel}
            onClick={() => setSide(otherSide)}
          >
            <Icon name={otherSide === "left" ? "panelLeft" : "panelRight"} />
          </Button>
          <Button shape="square" variant="quiet" aria-label={t("actions.close")} onClick={onClose}>
            <Icon name="close" />
          </Button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto scroll-py-3 px-5 pt-4 pb-5">
        <IsComplaining value={complaints > 0}>{children}</IsComplaining>
      </div>
      {footer ? (
        <div className="varanda-editor-panel-footer">{footer}</div>
      ) : (
        <div className="varanda-editor-panel-footer justify-end">
          <Button type="submit" variant="primary">
            {t("actions.done")}
          </Button>
        </div>
      )}
    </form>
  );
}

const isPhone = () => window.matchMedia("(width < 40rem)").matches;

/** How far a pointer may move during a press that is still a click. */
const stillness = 5;

/** What does something when pressed, or belongs to what is being edited. */
const notEmptySpace = [
  ".varanda-editor-panel",
  ".varanda-block",
  ".varanda-header-preview",
  ".varanda-deleted",
  "a, button, input, select, textarea, label, summary, dialog, [popover], [role=slider]",
].join();

const isEmptySpace = (target: EventTarget | null) =>
  target instanceof Element && !target.closest(notEmptySpace);
