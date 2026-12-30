import { gradientStyles } from "@varanda/contract";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, ChoiceField, Icon, InputField } from "../components/index.ts";
import { type Offset, withItemMoved } from "../moved.ts";
import { ThemeColorField } from "../surface/theme-color-field.tsx";
import type { Look, Palette } from "../theme/palette.ts";
import { gradientImage } from "../theme/variables.ts";
import { moveWithButton } from "../use-reorder.ts";

type Gradient = Extract<Look["background"], { kind: "gradient" }>;

type Props = {
  background: Gradient;
  /** Tell the colors apart, also when they are moved or removed. */
  stopIds: number[];
  palette: Palette;
  /** Changes with the same action in a row are one step of Undo. */
  onChange: (values: { background: Gradient; stopIds: number[] }, action?: string) => void;
};

const commonAngles = [0, 45, 90, 135, 180];
const maximumGradientColors = 4;
const minimumGradientColors = 2;

export function GradientFields({ background, stopIds, palette, onChange }: Props) {
  const { t } = useTranslation();
  const [announcement, setAnnouncement] = useState("");
  const { colors, style, angleInDegrees } = background;

  const change = (values: Partial<Gradient>, action?: string, ids = stopIds) =>
    onChange({ background: { ...background, ...values }, stopIds: ids }, action);

  function move(index: number, offset: Offset) {
    change(
      { colors: withItemMoved(colors, index, offset) },
      undefined,
      withItemMoved(stopIds, index, offset),
    );
    const color = colors[index];
    setAnnouncement(t("theme.colorMoved", { color, place: index + offset + 1 }));
  }

  function reverse() {
    change({ colors: colors.toReversed() }, undefined, stopIds.toReversed());
    setAnnouncement(t("theme.colorsReversed"));
  }

  function add() {
    const last = colors.at(-1) as string;
    change({ colors: [...colors, last] }, undefined, [...stopIds, Math.max(-1, ...stopIds) + 1]);
  }

  function remove(index: number) {
    const isKept = (_: unknown, place: number) => place !== index;
    change({ colors: colors.filter(isKept) }, undefined, stopIds.filter(isKept));
  }

  return (
    <>
      <div
        role="img"
        aria-label={t("theme.gradientPreview")}
        className="varanda-gradient-strip"
        style={{ background: gradientImage(background) }}
      />
      <ChoiceField
        label={t("theme.gradientStyle")}
        options={gradientStyles.map((value) => ({
          value,
          label: t(`theme.gradientStyles.${value}`),
        }))}
        value={style}
        onChange={(style) => change({ style })}
      />
      {style === "linear" && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-40 flex-1">
            <InputField
              label={t("theme.gradientAngle", { value: angleInDegrees })}
              type="range"
              min={0}
              max={360}
              step={5}
              value={angleInDegrees}
              onChange={(event) => change({ angleInDegrees: Number(event.target.value) }, "angle")}
            />
          </div>
          {/* biome-ignore lint/a11y/useSemanticElements: a fieldset would need a visible legend */}
          <div
            role="group"
            aria-label={t("theme.commonAngles")}
            className="varanda-gradient-angles"
          >
            {commonAngles.map((angle) => (
              <Button
                key={angle}
                aria-pressed={angle === angleInDegrees}
                onClick={() => change({ angleInDegrees: angle })}
              >
                {angle}°
              </Button>
            ))}
          </div>
        </div>
      )}
      <fieldset className="flex flex-col gap-3">
        <legend className="varanda-label mb-1.5">{t("theme.gradientColors")}</legend>
        <ol className="flex flex-col gap-4">
          {colors.map((color, index) => {
            const number = index + 1;
            return (
              <li key={stopIds[index]}>
                <ThemeColorField
                  palette={palette}
                  label={t("theme.gradientColor", { number })}
                  value={color}
                  onChange={(next) =>
                    change({ colors: colors.with(index, next) }, `gradient color ${stopIds[index]}`)
                  }
                  actions={
                    <div className="flex gap-1">
                      <Button
                        shape="square"
                        aria-label={t("theme.moveColorUp", { number })}
                        disabled={index === 0}
                        onClick={({ currentTarget }) =>
                          moveWithButton(currentTarget, -1, () => move(index, -1))
                        }
                      >
                        <Icon name="up" />
                      </Button>
                      <Button
                        shape="square"
                        aria-label={t("theme.moveColorDown", { number })}
                        disabled={index === colors.length - 1}
                        onClick={({ currentTarget }) =>
                          moveWithButton(currentTarget, 1, () => move(index, 1))
                        }
                      >
                        <Icon name="down" />
                      </Button>
                      {colors.length > minimumGradientColors && (
                        <Button
                          shape="square"
                          variant="quiet"
                          aria-label={t("theme.removeGradientColor", { number })}
                          onClick={() => remove(index)}
                        >
                          <Icon name="close" />
                        </Button>
                      )}
                    </div>
                  }
                />
              </li>
            );
          })}
        </ol>
        <div className="flex flex-wrap gap-2">
          {colors.length < maximumGradientColors && (
            <Button onClick={add}>
              <Icon name="add" />
              {t("theme.addGradientColor")}
            </Button>
          )}
          <Button onClick={reverse}>{t("theme.reverseColors")}</Button>
        </div>
      </fieldset>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </>
  );
}
