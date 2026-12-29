import { minimumBlockColumns, pageColumns } from "@varanda/contract";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { useWidthName } from "./width-names.ts";

type Props = {
  name: string;
  columns: number;
  onChange: (columns: number) => void;
  /** When it is let go. */
  onSettle: () => void;
};

/** The right edge of a Block, which changes its width when pulled or with the arrow keys. */
export function WidthHandle({ name, columns, onChange, onSettle }: Props) {
  const { t } = useTranslation();
  const nameOf = useWidthName();
  const start = useRef<{ x: number; columns: number; step: number }>(undefined);

  function letGo() {
    start.current = undefined;
    onSettle();
  }

  return (
    <div
      role="slider"
      tabIndex={0}
      className="varanda-width-handle"
      aria-label={t("group.widthOf", { name })}
      aria-valuemin={minimumBlockColumns}
      aria-valuemax={pageColumns}
      aria-valuenow={columns}
      aria-valuetext={nameOf(columns)}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        start.current = { x: event.clientX, columns, step: widthOfColumn(event.currentTarget) };
      }}
      onPointerMove={({ clientX }) => {
        if (!start.current?.step) return;
        // From where it started, because a Block may move to the next line as it grows.
        const { x, columns: before, step } = start.current;
        const pulled = allowed(before + Math.round((clientX - x) / step));
        if (pulled !== columns) onChange(pulled);
      }}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      onBlur={onSettle}
      onKeyDown={(event) => {
        const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
        if (!step) return;
        event.preventDefault();
        onChange(allowed(columns + step));
      }}
    />
  );
}

const allowed = (columns: number) => Math.min(pageColumns, Math.max(minimumBlockColumns, columns));

/** Together with the gap beside it. */
function widthOfColumn(handle: HTMLElement) {
  const grid = handle.closest(".varanda-groups");
  if (!grid) return 0;
  const gap = Number.parseFloat(getComputedStyle(grid).columnGap);
  return (grid.clientWidth + gap) / pageColumns;
}
