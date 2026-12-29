import { minimumBlockColumns, pageColumns } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { InputField } from "../components/index.ts";
import { namedWidths, useWidthName } from "./width-names.ts";

type Props = { columns: number; onChange: (columns: number) => void };

export function WidthSlider({ columns, onChange }: Props) {
  const { t } = useTranslation();
  const nameOf = useWidthName();
  return (
    <div>
      <InputField
        label={t("group.width")}
        type="range"
        min={minimumBlockColumns}
        max={pageColumns}
        value={columns}
        aria-valuetext={nameOf(columns)}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <div aria-hidden="true" className="relative mx-2 h-6 text-muted text-xs">
        {namedWidths.map((width) => (
          <span
            key={width.columns}
            className={`-translate-x-1/2 absolute ${width.columns === columns ? "font-bold text-ink" : ""}`}
            style={{ left: `${(width.columns - minimumBlockColumns) * step}%` }}
          >
            {width.fraction}
          </span>
        ))}
      </div>
      <p aria-hidden="true">{nameOf(columns)}</p>
    </div>
  );
}

const step = 100 / (pageColumns - minimumBlockColumns);
