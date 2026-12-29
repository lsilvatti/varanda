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
  onSettle: () => void;
  onClose: () => void;
  children: ReactNode;
};

/** Beside what is being edited and never over it. Below it on a phone. Give it a key per subject. */
export function EditorPanel(props: Props) {
  const { title, subjectId, isIncomplete, complaints, startsInField, children } = props;
  const { onComplain, onSettle, onClose } = props;
  const { t } = useTranslation();
  const form = useRef<HTMLFormElement>(null);
  const [opener] = useState(() => document.activeElement);
  const [side, setSide] = useState<"left" | "right">("right");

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
    const field = startsInField && form.current?.querySelector("input");
    (field || form.current)?.focus({ preventScroll: true });
  }, [startsInField]);

  useEffect(
    () => () => {
      // Unless it went elsewhere, such as to the next one being edited.
      const isFocusLost = document.activeElement === document.body;
      if (isFocusLost && opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    },
    [opener],
  );

  useEffect(() => {
    if (complaints === 0) return;
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [complaints]);

  const onKeyDown = useEffectEvent(({ key }: KeyboardEvent) => key === "Escape" && onClose());
  useEffect(() => {
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <form
      ref={form}
      tabIndex={-1}
      // Each field shows its own error, in the language of Varanda.
      noValidate
      aria-label={title}
      data-side={side}
      className="varanda-editor-panel"
      onBlur={onSettle}
      onPointerUp={onSettle}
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
        <Button shape="square" variant="quiet" aria-label={t("actions.close")} onClick={onClose}>
          <Icon name="close" />
        </Button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto scroll-py-3 px-5 pt-4 pb-5">
        <IsComplaining value={complaints > 0}>{children}</IsComplaining>
      </div>
      {/* Without one, browsers ignore Enter in a form with several fields. */}
      <button type="submit" hidden />
    </form>
  );
}

const isPhone = () => window.matchMedia("(width < 40rem)").matches;
