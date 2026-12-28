import { useTranslation } from "react-i18next";
import { Icon } from "../icon.tsx";

type Props = {
  query: string;
  onChange: (query: string) => void;
  onSubmit: () => void;
};

export function SearchBox({ query, onChange, onSubmit }: Props) {
  const { t } = useTranslation();
  return (
    <search className="varanda-search order-last w-full sm:order-none">
      <form
        className="relative flex items-center"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <span className="pointer-events-none absolute left-4.5 text-muted">
          <Icon>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-4-4" />
          </Icon>
        </span>
        <input
          type="search"
          aria-label={t("search.label")}
          placeholder={t("search.placeholder")}
          autoComplete="off"
          enterKeyHint="go"
          value={query}
          onChange={(event) => onChange(event.target.value)}
          className="h-13 rounded-2xl border-0 bg-panel pr-5 pl-13 text-lg"
        />
      </form>
    </search>
  );
}
