import { minimumBlockColumns, pageColumns } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { Field } from "../components/index.ts";
import { namedWidths, useWidthName } from "./width-names.ts";

type Props = { columns: number; onChange: (columns: number) => void };

export function WidthSlider({ columns, onChange }: Props) {
  const { t } = useTranslation();
  const nameOf = useWidthName();
  const label = nameOf(columns);
  return (
    <Field label={t("group.width")} help={t("group.widthHelp")} className="varanda-width">
      {(control) => (
        <>
          <span aria-hidden="true" className="varanda-width-value">
            {label}
          </span>
          <input
            {...control}
            type="range"
            min={minimumBlockColumns}
            max={pageColumns}
            value={columns}
            aria-valuetext={label}
            className="varanda-input"
            onChange={(event) => onChange(Number(event.target.value))}
          />
          <div aria-hidden="true" className="varanda-width-marks">
            {namedWidths.map((width) => (
              <span
                key={width.columns}
                data-selected={width.columns === columns || undefined}
                style={{ left: `${(width.columns - minimumBlockColumns) * step}%` }}
              >
                {width.fraction}
              </span>
            ))}
          </div>
        </>
      )}
    </Field>
  );
}

const step = 100 / (pageColumns - minimumBlockColumns);
