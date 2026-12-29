import { useTranslation } from "react-i18next";
import { useSettings } from "./settings/use-settings.ts";

/** Numbers with their units, as the language writes them. */
export function useMeasures() {
  const { language } = useTranslation().i18n;
  const unit = useSettings().data?.temperatureUnit ?? "celsius";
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
    bytes(value: number, step: 1000 | 1024) {
      const power = Math.min(
        units.length - 1,
        Math.max(0, Math.floor(Math.log(value) / Math.log(step))),
      );
      const amount = value / step ** power;
      return write(amount, {
        style: "unit",
        unit: units[power],
        maximumFractionDigits: amount < 10 ? 1 : 0,
      });
    },
    /** Only the largest unit, because nobody plans by the minutes after a month. */
    duration(seconds: number) {
      const [unit, length] = durations.find(([, length]) => seconds >= length) ?? shortest;
      return write(Math.floor(seconds / length), { style: "unit", unit, unitDisplay: "long" });
    },
  };
}

const units = ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte", "petabyte"];
const shortest = ["minute", 60] as const;
const durations = [["day", 86_400], ["hour", 3_600], shortest] as const;
