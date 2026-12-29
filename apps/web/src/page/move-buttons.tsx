import type { MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button, Icon } from "../components/index.ts";
import type { Offset } from "../moved.ts";
import { moveWithButton } from "../use-reorder.ts";

export type Moves = {
  canMove: (offset: Offset) => boolean;
  onMove: (offset: Offset) => void;
};

type Props = Moves & {
  /** What is moved, for lists. Leave out in a panel, whose title says it, to show words. */
  name?: string | undefined;
};

/** For whoever cannot drag. They move by the same rules as the arrow keys on a grip. */
export function MoveButtons({ name, canMove, onMove }: Props) {
  const { t } = useTranslation();
  const propsOf = (offset: Offset) => ({
    disabled: !canMove(offset),
    onClick: ({ currentTarget }: MouseEvent<HTMLButtonElement>) =>
      moveWithButton(currentTarget, offset, () => onMove(offset)),
  });
  if (name === undefined) {
    return (
      <div className="flex flex-wrap gap-2">
        <Button {...propsOf(-1)}>{t("actions.moveEarlier")}</Button>
        <Button {...propsOf(1)}>{t("actions.moveLater")}</Button>
      </div>
    );
  }
  // Narrow, to leave room for the name on the smallest phone.
  return (
    <div className="flex">
      <Button
        shape="square"
        variant="quiet"
        className="w-8"
        aria-label={t("actions.moveNamedEarlier", { name })}
        {...propsOf(-1)}
      >
        <Icon name="up" />
      </Button>
      <Button
        shape="square"
        variant="quiet"
        className="w-8"
        aria-label={t("actions.moveNamedLater", { name })}
        {...propsOf(1)}
      >
        <Icon name="down" />
      </Button>
    </div>
  );
}
