import type { Surface } from "@varanda/contract";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, HelpText, Icon } from "../components/index.ts";
import type { Look } from "../theme/palette.ts";
import { type SurfaceTarget, surfaceTargets } from "./theme-options.ts";

type Surfaces = Partial<Record<`${SurfaceTarget}Surface`, Surface>>;
type Overwrite = { after: Look; message: string };

/** Surfaces only hold plain values, in no particular order. */
const isSame = (one: Surface, other: Surface) =>
  Object.keys({ ...one, ...other }).every(
    (key) => one[key as keyof Surface] === other[key as keyof Surface],
  );

/** Replaces whole Surfaces, and offers `undo` beside them while nothing else was changed since. */
export function useSurfaceChanges(look: Look, setLook: (look: Look) => void, undo?: () => void) {
  const [last, setLast] = useState<Overwrite>();
  const undoable = last?.after === look ? last : undefined;
  // Forgotten at the next change, so that a Redo does not bring the offer back with the focus.
  if (last && !undoable) setLast(undefined);

  function overwrite(surfaces: Surfaces, message: string) {
    const replaced = surfaceTargets.filter((target) => {
      const next = surfaces[`${target}Surface`];
      return next && !isSame(look[`${target}Surface`], next);
    });
    if (replaced.length === 0) return;
    const after = { ...look, ...surfaces };
    setLook(after);
    // What had no choice of its own loses nothing.
    const losesChoices = replaced.some(
      (target) => Object.keys(look[`${target}Surface`]).length > 0,
    );
    setLast(losesChoices ? { after, message } : undefined);
  }

  return { overwrite, undoable, undo };
}

type Props = {
  look: Look;
  /** The Surface whose fields are shown. */
  target: SurfaceTarget;
  changes: ReturnType<typeof useSurfaceChanges>;
};

/** Sets the look once instead of four times. */
export function SurfaceActions({ look, target, changes }: Props) {
  const { t } = useTranslation();
  const [isChoosing, setIsChoosing] = useState(false);
  const copyButton = useRef<HTMLButtonElement>(null);
  const undoButton = useRef<HTMLButtonElement>(null);
  const messageId = useId();
  const { overwrite, undoable, undo } = changes;
  const nameOf = (value: SurfaceTarget) => t(`theme.surfaceTargets.${value}`);

  // What was pressed may be gone or disabled now. From here, one press takes the change back.
  useEffect(() => {
    if (!undoable) return;
    undoButton.current?.focus();
    // Taken back, by this button or a shortcut, the button is gone and the focus with it.
    return () => {
      if (document.activeElement === document.body) copyButton.current?.focus();
    };
  }, [undoable]);

  function copy(source: SurfaceTarget) {
    setIsChoosing(false);
    copyButton.current?.focus();
    overwrite(
      { [`${target}Surface`]: look[`${source}Surface`] },
      t("theme.copiedFrom", { name: nameOf(source) }),
    );
  }

  function applyToAll() {
    const surface = look[`${target}Surface`];
    overwrite(
      Object.fromEntries(surfaceTargets.map((value) => [`${value}Surface`, surface])),
      t("theme.appliedToAll"),
    );
  }

  return (
    <div className="varanda-surface-actions flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button onClick={applyToAll}>{t("theme.applyToAll")}</Button>
        <Button
          ref={copyButton}
          aria-expanded={isChoosing}
          onClick={() => setIsChoosing(!isChoosing)}
        >
          {t("theme.copyFrom")}
        </Button>
      </div>
      {isChoosing && (
        <fieldset>
          <legend className="varanda-label mb-1.5">{t("theme.copyFromLabel")}</legend>
          <div className="flex flex-wrap gap-2">
            {surfaceTargets
              .filter((value) => value !== target)
              .map((value) => (
                <Button key={value} onClick={() => copy(value)}>
                  {nameOf(value)}
                </Button>
              ))}
          </div>
        </fieldset>
      )}
      {/* Always there, so that what appears in it is read aloud. */}
      <p role="status" id={messageId}>
        {undoable && <HelpText>{undoable.message}</HelpText>}
      </p>
      {undoable && (
        <Button ref={undoButton} className="self-start" aria-describedby={messageId} onClick={undo}>
          <Icon name="undo" />
          {t("actions.undo")}
        </Button>
      )}
    </div>
  );
}
