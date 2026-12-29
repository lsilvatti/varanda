import {
  borderStyles,
  maximumBorderInPixels,
  maximumRadiusInPixels,
  type ShadowKind,
  type Surface,
  shadowKinds,
} from "@varanda/contract";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button, ChoiceField, InputField, SelectField } from "../components/index.ts";
import type { Palette } from "../theme/palette.ts";
import {
  colorOf,
  isOfTheme,
  isShadowPreset,
  type ResolvedSurface,
  resolveSurface,
  safeOpacityInPercent,
  shadowColorOf,
  usualRadiusInPixels,
} from "./surface.ts";

type Props = {
  surface: Surface;
  /** From the levels above, the Theme first. */
  inherited: Surface[];
  palette: Palette;
  /** What it measures until one is chosen. Null where there are no corners to round. */
  usualRadius?: number | null;
  /** Gives the whole surface. The field tells which changes belong together. */
  onChange: (surface: Surface, field: string) => void;
};

/** Everything about a surface. What is left alone keeps following the level above. */
export function SurfaceFields(props: Props) {
  const { surface, inherited, palette, onChange } = props;
  const { usualRadius = usualRadiusInPixels.block } = props;
  const { t } = useTranslation();
  const resolved = resolveSurface(...inherited, surface);
  const {
    opacityInPercent,
    blurInPercent,
    borderInPixels,
    borderStyle,
    borderOpacityInPercent,
    shadow,
    shadowColor,
  } = resolved;
  const radius = resolved.radiusInPixels ?? usualRadius;
  const update = (values: Surface) =>
    onChange({ ...surface, ...values }, Object.keys(values).join());

  return (
    <>
      <SurfaceGroup label={t("surface.groups.fill")}>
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
        {opacityInPercent < 100 && (
          <InputField
            label={t("surface.blur", { value: blurInPercent })}
            type="range"
            min={0}
            max={100}
            step={5}
            value={blurInPercent}
            onChange={(event) => update({ blurInPercent: Number(event.target.value) })}
          />
        )}
      </SurfaceGroup>
      <SurfaceGroup label={t("surface.groups.border")}>
        <InputField
          label={t("surface.border", { value: borderInPixels })}
          type="range"
          min={0}
          max={maximumBorderInPixels}
          value={borderInPixels}
          onChange={(event) => update({ borderInPixels: Number(event.target.value) })}
        />
        {borderInPixels > 0 && (
          <>
            <ChoiceField
              label={t("surface.borderStyle")}
              options={borderStyles.map((value) => ({
                value,
                label: t(`surface.borderStyles.${value}`),
              }))}
              value={borderStyle}
              onChange={(borderStyle) => update({ borderStyle })}
            />
            <SurfaceColorField
              label={t("surface.borderColor")}
              ownLabel={t("surface.ownBorderColor")}
              color={resolved.borderColor}
              palette={palette}
              onChange={(borderColor) => update({ borderColor })}
            />
            <InputField
              label={t("surface.borderOpacity", { value: borderOpacityInPercent })}
              type="range"
              min={0}
              max={100}
              step={5}
              value={borderOpacityInPercent}
              onChange={(event) => update({ borderOpacityInPercent: Number(event.target.value) })}
            />
          </>
        )}
      </SurfaceGroup>
      <SurfaceGroup label={t("surface.groups.cornersAndShadow")}>
        {usualRadius !== null && radius !== null && (
          <InputField
            label={t("surface.radius", { value: radius })}
            type="range"
            min={0}
            max={maximumRadiusInPixels}
            value={radius}
            onChange={(event) => update({ radiusInPixels: Number(event.target.value) })}
          />
        )}
        <SelectField
          label={t("surface.shadow")}
          value={shadow}
          onChange={(event) => {
            const next = event.target.value as ShadowKind;
            // A glow shines in the primary color by default unless a shadow color was already picked.
            if (next === "glow" && surface.shadowColor === undefined && shadowColor === "black") {
              update({ shadow: next, shadowColor: "primary" });
            } else {
              update({ shadow: next });
            }
          }}
        >
          {shadowKinds.map((value) => (
            <option key={value} value={value}>
              {t(`surface.shadows.${value}`)}
            </option>
          ))}
        </SelectField>
        {shadow !== "none" && (
          <ShadowColorField
            color={shadowColor}
            palette={palette}
            onChange={(shadowColor) => update({ shadowColor })}
          />
        )}
      </SurfaceGroup>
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

const SurfaceGroup = ({ label, children }: { label: string; children: ReactNode }) => (
  <fieldset className="varanda-surface-group flex min-w-0 flex-col gap-4">
    <legend className="varanda-label mb-3 w-full border-line border-b pb-1">{label}</legend>
    {children}
  </fieldset>
);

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

type ShadowColorProps = {
  color: ResolvedSurface["shadowColor"];
  palette: Palette;
  onChange: (color: ResolvedSurface["shadowColor"]) => void;
};

function ShadowColorField({ color, palette, onChange }: ShadowColorProps) {
  const { t } = useTranslation();
  const ownColor = shadowColorOf(color, palette);
  return (
    <>
      <ChoiceField
        label={t("surface.shadowColor")}
        options={(["black", "primary", "accent", "own"] as const).map((value) => ({
          value,
          label: t(`surface.shadowColors.${value}`),
        }))}
        value={isShadowPreset(color) ? color : "own"}
        onChange={(value) => onChange(value === "own" ? ownColor : value)}
      />
      {!isShadowPreset(color) && (
        <InputField
          label={t("surface.ownShadowColor")}
          type="color"
          value={color}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </>
  );
}
