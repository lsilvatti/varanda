import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ColorField } from "../components/index.ts";
import type { Palette } from "../theme/palette.ts";

type Props = {
  label: string;
  value: string;
  /** Of the Theme, whose own colors are offered. */
  palette: Palette;
  onChange: (color: string) => void;
  actions?: ReactNode;
};

/** A `ColorField` with its texts and the colors of the Theme, for every color of a Theme. */
export function ThemeColorField({ palette, ...props }: Props) {
  const { t } = useTranslation();
  return (
    <ColorField
      {...props}
      invalidMessage={t("colorField.invalid")}
      swatchesLabel={t("colorField.themeColors")}
      swatches={[
        { name: t("surface.colors.primary"), color: palette.primary },
        { name: t("surface.colors.accent"), color: palette.accent },
        { name: t("theme.background"), color: palette.background },
        { name: t("surface.colors.panel"), color: palette.panel },
      ]}
    />
  );
}
