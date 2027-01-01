import type { IntegrationUnit, SizeUnit } from "@varanda/contract";
import { formatBytes } from "../format-bytes.ts";

export type FigureValue =
  | { unit: "text"; value: string | null }
  | { unit: Exclude<IntegrationUnit, "text">; value: number | null };

const secondUnit = ["second", 1] as const;
const durationUnits = [["day", 86_400], ["hour", 3_600], ["minute", 60], secondUnit] as const;

/** Formats one figure of an Integration, or an en-dash when it has no current value. */
export function formatFigureValue(
  figure: FigureValue,
  language: string,
  sizeUnit: SizeUnit,
): string {
  if (figure.value === null) return "–";
  if (figure.unit === "text") return figure.value;

  const write = (value: number, options: Intl.NumberFormatOptions) =>
    new Intl.NumberFormat(language, options).format(value);

  switch (figure.unit) {
    case "number":
      return write(figure.value, { maximumFractionDigits: 2 });
    case "percentage":
      return formatPercent(figure.value, write);
    case "fraction":
      return formatPercent(figure.value * 100, write);
    case "bytes":
      return formatBytes(figure.value, { sizeUnit }, write);
    case "bytes-per-second":
      return formatBytes(figure.value, { sizeUnit, isPerSecond: true }, write);
    case "duration":
      return formatDuration(figure.value, write);
  }
}

/** Formats a progress bar's percentage, clamped to 0–100. */
export function formatProgressPercent(percent: number, language: string): string {
  const clamped = Math.min(100, Math.max(0, percent));
  return formatPercent(clamped, (value, options) =>
    new Intl.NumberFormat(language, options).format(value),
  );
}

type Writer = (value: number, options: Intl.NumberFormatOptions) => string;

/** Rounds, except that nothing below 100 reads as 100%: a download at 99.9% is not finished. */
function formatPercent(value: number, write: Writer) {
  const shown = value < 100 ? Math.min(value, 99) : value;
  return write(shown / 100, { style: "percent", maximumFractionDigits: shown < 10 ? 1 : 0 });
}

function formatDuration(seconds: number, write: Writer) {
  const total = Math.max(0, Math.floor(seconds));
  const index = durationUnits.findIndex(([, length]) => total >= length);
  const primaryIndex = index === -1 ? durationUnits.length - 1 : index;
  const [unit, length] = durationUnits[primaryIndex] ?? secondUnit;
  const primary = Math.floor(total / length);
  const parts = [write(primary, { style: "unit", unit, unitDisplay: "narrow" })];

  const next = durationUnits[primaryIndex + 1];
  if (next) {
    const [nextUnit, nextLength] = next;
    const secondary = Math.floor((total % length) / nextLength);
    if (secondary > 0) {
      parts.push(write(secondary, { style: "unit", unit: nextUnit, unitDisplay: "narrow" }));
    }
  }
  return parts.join(" ");
}
