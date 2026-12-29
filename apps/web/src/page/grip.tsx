import { useTranslation } from "react-i18next";
import { Button, Icon } from "../components/index.ts";
import type { Offset } from "../moved.ts";

type Props = {
  name: string;
  onGrab: (point: { x: number; y: number }) => void;
  onMove: (offset: Offset) => void;
};

/** For what was drawn in another place, or drawn again, and lost the focus on the way. */
export const focusGrip = (id: string) =>
  document.querySelector<HTMLElement>(`[data-id="${id}"] .varanda-grip`)?.focus();

/** Moves a Group or a Service, by dragging it or with the arrow keys. */
export function Grip({ name, onGrab, onMove }: Props) {
  const { t } = useTranslation();
  return (
    <Button
      shape="square"
      variant="quiet"
      className="varanda-grip"
      aria-label={t("actions.move", { name })}
      aria-describedby="editor-help"
      onPointerDown={({ button, clientX, clientY }) =>
        button === 0 && onGrab({ x: clientX, y: clientY })
      }
      onKeyDown={(event) => {
        const offset = offsets[event.key];
        if (!offset) return;
        event.preventDefault();
        onMove(offset);
      }}
    >
      <Icon name="grip" />
    </Button>
  );
}

const offsets: Record<string, Offset> = {
  ArrowLeft: -1,
  ArrowUp: -1,
  ArrowRight: 1,
  ArrowDown: 1,
};
