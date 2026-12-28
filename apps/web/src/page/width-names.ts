import { pageColumns } from "@varanda/contract";
import { useTranslation } from "react-i18next";

/** The widths with a name of their own, as fractions of the Page. */
export const namedWidths = [
  { columns: 3, fraction: "1/4" },
  { columns: 4, fraction: "1/3" },
  { columns: 6, fraction: "1/2" },
  { columns: 8, fraction: "2/3" },
  { columns: 9, fraction: "3/4" },
  { columns: 12, fraction: "1/1" },
];

export function useWidthName() {
  const { t } = useTranslation();
  return (columns: number) =>
    namedWidths.some((width) => width.columns === columns)
      ? t(`group.widths.${columns}`)
      : t("group.columns", { columns, pageColumns });
}
