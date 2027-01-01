import { useTranslation } from "react-i18next";
import { formatBytes } from "./format-bytes.ts";
import { type FigureValue, formatFigureValue } from "./integrations/format-figure.ts";
import { useSettings } from "./settings/use-settings.ts";

/** Numbers with their units, as the language writes them. */
export function useMeasures() {
  const { language } = useTranslation().i18n;
  const { temperatureUnit: unit = "celsius", sizeUnit = "automatic" } = useSettings().data ?? {};
  const write = (value: number, options: Intl.NumberFormatOptions) =>
    new Intl.NumberFormat(language, options).format(value);

  return {
    percent: (value: number) =>
      write(value / 100, { style: "percent", maximumFractionDigits: value < 10 ? 1 : 0 }),
    /** In the unit chosen in the Settings. */
    temperature: (celsius: number) =>
      write(unit === "celsius" ? celsius : (celsius * 9) / 5 + 32, {
        style: "unit",
        unit,
        maximumFractionDigits: 0,
      }),
    time: (milliseconds: number) =>
      new Intl.DateTimeFormat(language, { timeStyle: "medium" }).format(milliseconds),
    /** Memory is made in powers of two, while disks are sold in powers of ten. */
    bytes: (value: number, usualStep: 1000 | 1024) =>
      formatBytes(value, { sizeUnit, usualStep }, write),
    /** Of the network, where a number below a kilobyte says nothing. */
    speed: (bytesPerSecond: number) =>
      formatBytes(bytesPerSecond, { sizeUnit, isPerSecond: true, skipsBytes: true }, write),
    /** One of an Integration, or an en-dash when it has no current value. */
    figure: (figure: FigureValue) => formatFigureValue(figure, language, sizeUnit),
    /** Only the largest unit, because nobody plans by the minutes after a month. */
    duration(seconds: number) {
      const [unit, length] = durations.find(([, length]) => seconds >= length) ?? shortest;
      return write(Math.floor(seconds / length), { style: "unit", unit, unitDisplay: "long" });
    },
  };
}

const shortest = ["minute", 60] as const;
const durations = [["day", 86_400], ["hour", 3_600], shortest] as const;
