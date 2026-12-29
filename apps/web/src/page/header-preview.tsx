import type { HeaderPartKind, Page } from "@varanda/contract";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Bar } from "../components/index.ts";
import { Brand, HeaderFrame, MenuButton } from "../shell/index.ts";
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
    weather: null,
    menu: <MenuButton />,
  };
  return (
    <section aria-label={t("header.preview")} className="varanda-header-preview">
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
