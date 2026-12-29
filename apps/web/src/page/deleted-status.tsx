import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, classes, Icon } from "../components/index.ts";

/** A Block or Service that was just deleted. */
export type Deletion = { id: string; name: string };

/** Long enough to read the name and reach the button. */
const shownForMilliseconds = 10_000;

type Props = {
  /** Nothing once it can no longer be taken back from here. */
  deletion: Deletion | undefined;
  onUndo: () => void;
  onExpire: () => void;
};

/** Says what was deleted, with the way back, instead of asking first. */
export function DeletedStatus({ deletion, onUndo, onExpire }: Props) {
  const { t } = useTranslation();
  const textId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  // Browsers do not always say that the pointer or the focus left what was emptied.
  if (!deletion && (isHovered || isFocused)) {
    setIsHovered(false);
    setIsFocused(false);
  }

  // The focus was on what is now gone. From here, one press takes that back.
  useEffect(() => {
    if (deletion) button.current?.focus();
  }, [deletion]);

  const expire = useEffectEvent(onExpire);
  const isWaiting = deletion !== undefined && !isHovered && !isFocused;
  useEffect(() => {
    if (!isWaiting) return;
    const timer = setTimeout(expire, shownForMilliseconds);
    return () => clearTimeout(timer);
  }, [isWaiting]);

  return (
    // Always there, so that what appears in it is read aloud.
    // biome-ignore lint/a11y/noStaticElementInteractions: not a control, only keeps it from leaving.
    <div
      className={classes("varanda-deleted", !deletion && "sr-only")}
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
    >
      <p role="status" id={textId}>
        {deletion && <span key={deletion.id}>{t("page.deleted", { name: deletion.name })}</span>}
      </p>
      {deletion && (
        <Button ref={button} aria-describedby={textId} onClick={onUndo}>
          <Icon name="undo" />
          {t("actions.undo")}
        </Button>
      )}
    </div>
  );
}
