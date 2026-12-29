import { maximumBorderInPixels, type Surface } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { Button, ChoiceField, InputField } from "../components/index.ts";
import type { Palette } from "../theme/palette.ts";
import {
  colorOf,
  isOfTheme,
  type ResolvedSurface,
  resolveSurface,
  safeOpacityInPercent,
} from "./surface.ts";

type Props = {
  surface: Surface;
  /** From the levels above, the Theme first. */
  inherited: Surface[];
  palette: Palette;
  /** Gives the whole surface. The field tells which changes belong together. */
  onChange: (surface: Surface, field: string) => void;
};

/** Everything about a surface. What is left alone keeps following the level above. */
export function SurfaceFields({ surface, inherited, palette, onChange }: Props) {
  const { t } = useTranslation();
  const resolved = resolveSurface(...inherited, surface);
  const { opacityInPercent, blurInPercent, borderInPixels, shadow } = resolved;
  const isOpaque = opacityInPercent === 100;
  const update = (values: Surface) =>
    onChange({ ...surface, ...values }, Object.keys(values).join());

  return (
    <>
      <SurfaceColorField
        label={t("surface.color")}
        ownLabel={t("surface.ownColor")}
        color={resolved.color}
        palette={palette}
        onChange={(color) => update({ color })}
      />
      <InputField
        label={t("surface.opacity", { value: opacityInPercent })}
        help={opacityInPercent < safeOpacityInPercent ? t("surface.opacityHelp") : undefined}
        type="range"
        min={0}
        max={100}
        step={5}
        value={opacityInPercent}
        onChange={(event) => update({ opacityInPercent: Number(event.target.value) })}
      />
      <InputField
        label={t("surface.blur", { value: blurInPercent })}
        help={isOpaque ? t("surface.blurHelp") : undefined}
        type="range"
        min={0}
        max={100}
        step={5}
        disabled={isOpaque}
        value={blurInPercent}
        onChange={(event) => update({ blurInPercent: Number(event.target.value) })}
      />
      <InputField
        label={t("surface.border", { value: borderInPixels })}
        type="range"
        min={0}
        max={maximumBorderInPixels}
        value={borderInPixels}
        onChange={(event) => update({ borderInPixels: Number(event.target.value) })}
      />
      {borderInPixels > 0 && (
        <SurfaceColorField
          label={t("surface.borderColor")}
          ownLabel={t("surface.ownBorderColor")}
          color={resolved.borderColor}
          palette={palette}
          onChange={(borderColor) => update({ borderColor })}
        />
      )}
      <ChoiceField
        label={t("surface.shadow")}
        options={(["none", "soft", "medium", "strong"] as const).map((value) => ({
          value,
          label: t(`surface.shadows.${value}`),
        }))}
        value={shadow}
        onChange={(shadow) => update({ shadow })}
      />
      <Button
        className="self-start"
        disabled={Object.keys(surface).length === 0}
        onClick={() => onChange({}, "reset")}
      >
        {t("surface.reset")}
      </Button>
    </>
  );
}

type ColorProps = {
  label: string;
  ownLabel: string;
  color: ResolvedSurface["color"];
  palette: Palette;
  onChange: (color: ResolvedSurface["color"]) => void;
};

function SurfaceColorField({ label, ownLabel, color, palette, onChange }: ColorProps) {
  const { t } = useTranslation();
  const ownColor = colorOf(color, palette);
  return (
    <>
      <ChoiceField
        label={label}
        options={(["panel", "primary", "accent", "own"] as const).map((value) => ({
          value,
          label: t(`surface.colors.${value}`),
        }))}
        value={isOfTheme(color) ? color : "own"}
        // One's own color starts from the one being replaced.
        onChange={(value) => onChange(value === "own" ? ownColor : value)}
      />
      {!isOfTheme(color) && (
        <InputField
          label={ownLabel}
          type="color"
          value={color}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </>
  );
}
