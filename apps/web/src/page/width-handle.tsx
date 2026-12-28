import { minimumGroupColumns, pageColumns } from "@varanda/contract";
import { useRef } from "react";
import { useTranslation } from "react-i18next";

type Props = {
  name: string;
  columns: number;
  /** While it is being pulled. */
  onPreview: (columns: number) => void;
  onChange: (columns: number) => void;
};

/** The right edge of a Block, which changes its width when pulled or with the arrow keys. */
export function WidthHandle({ name, columns, onPreview, onChange }: Props) {
  const { t } = useTranslation();
  const start = useRef<{ x: number; columns: number; step: number }>(undefined);

  return (
    <div
      role="slider"
      tabIndex={0}
      className="varanda-width-handle"
      aria-label={t("group.widthOf", { name })}
      aria-valuemin={minimumGroupColumns}
      aria-valuemax={pageColumns}
      aria-valuenow={columns}
      aria-valuetext={t("group.columns", { columns, pageColumns })}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        start.current = { x: event.clientX, columns, step: widthOfColumn(event.currentTarget) };
      }}
      onPointerMove={({ clientX }) => {
        // From where it started, because a Block may move to the next line as it grows.
        const { x, columns: before, step } = start.current ?? {};
        if (x === undefined || before === undefined || !step) return;
        onPreview(allowed(before + Math.round((clientX - x) / step)));
      }}
      onPointerUp={() => {
        start.current = undefined;
        onChange(columns);
      }}
      onPointerCancel={() => {
        onPreview(start.current?.columns ?? columns);
        start.current = undefined;
      }}
      onKeyDown={(event) => {
        const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
        if (!step) return;
        event.preventDefault();
        onChange(allowed(columns + step));
      }}
    />
  );
}

const allowed = (columns: number) => Math.min(pageColumns, Math.max(minimumGroupColumns, columns));

/** Together with the gap beside it. */
function widthOfColumn(handle: HTMLElement) {
  const grid = handle.closest(".varanda-groups");
  if (!grid) return 0;
  const gap = Number.parseFloat(getComputedStyle(grid).columnGap);
  return (grid.clientWidth + gap) / pageColumns;
}
