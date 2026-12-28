import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Icon } from "../icon.tsx";

type Props = {
  onEdit: () => void;
  onLogOut: () => void;
};

const itemStyle =
  "flex min-h-12 w-full items-center gap-3 rounded-none px-4 text-left font-normal hover:bg-accent/30 focus-visible:-outline-offset-2";

/** The browser closes a popover on Escape or an outside click, and returns the focus. */
export function PageMenu({ onEdit, onLogOut }: Props) {
  const { t } = useTranslation();
  return (
    <>
      <button
        type="button"
        popoverTarget="page-menu"
        aria-label={t("page.menu")}
        className="varanda-menu-button flex size-12 flex-none items-center justify-center px-0"
      >
        <Icon>
          <path d="M4 7h16M4 12h16M4 17h16" />
        </Icon>
      </button>
      <div
        id="page-menu"
        popover="auto"
        className="varanda-menu w-60 rounded-2xl border border-line bg-panel py-1.5 text-ink shadow-lg"
      >
        <button type="button" className={itemStyle} onClick={onEdit}>
          <Icon>
            <path d="m4 20 1-4L16 5l3 3L8 19Z" />
          </Icon>
          {t("page.edit")}
        </button>
        <Link to="/settings" className={itemStyle}>
          <Icon>
            <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
            <circle cx="16" cy="7" r="3" />
            <circle cx="8" cy="17" r="3" />
          </Icon>
          {t("settings.title")}
        </Link>
        <button type="button" className={`${itemStyle} border-line border-t`} onClick={onLogOut}>
          <Icon>
            <path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9" />
          </Icon>
          {t("page.logOut")}
        </button>
      </div>
    </>
  );
}
