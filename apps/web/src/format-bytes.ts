import type { SizeUnit } from "@varanda/contract";

type Writer = (value: number, options: Intl.NumberFormatOptions) => string;
type Options = {
  /** The one chosen in the Settings. */
  sizeUnit: SizeUnit;
  /** What to count in when nothing else was chosen. */
  usualStep?: 1000 | 1024;
  isPerSecond?: boolean;
  /** Starts at kilobytes, for a number that keeps changing not to jump between units. */
  skipsBytes?: boolean;
};

const decimalUnits = ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte", "petabyte"];
/** The browser has no names for these, which are the same in every language. */
const binaryUnits = ["B", "KiB", "MiB", "GiB", "TiB", "PiB"];

/** A size or a speed, in the largest unit that it fills. */
export function formatBytes(value: number, options: Options, write: Writer) {
  const { sizeUnit, usualStep = 1000, isPerSecond = false, skipsBytes = false } = options;
  const step = { automatic: usualStep, decimal: 1000, binary: 1024 }[sizeUnit];
  const fitting = value === 0 ? 0 : Math.floor(Math.log(Math.abs(value)) / Math.log(step));
  const power = Math.min(decimalUnits.length - 1, Math.max(skipsBytes ? 1 : 0, fitting));
  const amount = value / step ** power;
  const maximumFractionDigits = Math.abs(amount) < 10 ? 1 : 0;
  if (sizeUnit === "binary") {
    const unit = `${binaryUnits[power]}${isPerSecond ? "/s" : ""}`;
    return `${write(amount, { maximumFractionDigits })}\u00a0${unit}`;
  }
  const unit = `${decimalUnits[power]}${isPerSecond ? "-per-second" : ""}`;
  return write(amount, { style: "unit", unit, maximumFractionDigits });
}
