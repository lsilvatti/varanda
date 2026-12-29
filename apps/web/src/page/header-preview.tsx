import type { HeaderPartKind, Page } from "@varanda/contract";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Bar, Plate } from "../components/index.ts";
import { Brand, HeaderFrame, MenuButton } from "../shell/index.ts";
import { WeatherNow } from "../weather/weather.tsx";
import { Clock } from "./clock.tsx";
import { SearchBox } from "./search-box.tsx";
import { Shortcuts, shortcutsOf } from "./shortcuts.tsx";

type Props = {
  page: Page;
  selected: HeaderPartKind | undefined;
  onSelect: (kind: HeaderPartKind) => void;
};

/** The Header as the Page will show it. Clicking a part selects it, instead of using it. */
export function HeaderPreview({ page, selected, onSelect }: Props) {
  const { t } = useTranslation();
  const { city, showsCityName } = page.header.weather;
  const contents: Record<HeaderPartKind, ReactNode> = {
    brand: <Brand />,
    shortcuts:
      shortcutsOf(page).length > 0 ? (
        <Shortcuts page={page} />
      ) : (
        <Bar className="px-4 text-muted">{t("header.noShortcuts")}</Bar>
      ),
    search: <SearchBox query="" onChange={() => {}} onSubmit={() => {}} />,
    clock: <Clock />,
    weather: city ? (
      <WeatherNow city={city} showsCityName={showsCityName} />
    ) : (
      <Bar className="px-4 text-muted">{t("weather.noCity")}</Bar>
    ),
    menu: <MenuButton />,
  };
  return (
    <section aria-label={t("header.preview")} className="varanda-header-preview">
      <Plate className="varanda-header-preview-hint mx-auto mb-2 text-muted text-sm">
        {t("header.previewHint")}
      </Plate>
      <HeaderFrame
        header={page.header}
        parts={page.header.parts
          .filter(({ isShown }) => isShown)
          .map(({ kind }) => ({
            kind,
            content: (
              <>
                <div inert className="contents">
                  {contents[kind]}
                </div>
                <button
                  type="button"
                  aria-label={t("actions.editNamed", { name: t(`header.parts.${kind}`) })}
                  data-selected={kind === selected || undefined}
                  className="varanda-header-target"
                  onClick={() => onSelect(kind)}
                />
              </>
            ),
          }))}
      />
    </section>
  );
}
