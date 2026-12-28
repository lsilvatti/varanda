import { useTranslation } from "react-i18next";
import { Bar, Icon } from "../components/index.ts";

type Props = {
  query: string;
  /** While the Page has not arrived, so that the box is already in its place. */
  disabled?: boolean;
  onChange: (query: string) => void;
  onSubmit: () => void;
};

export function SearchBox({ query, disabled = false, onChange, onSubmit }: Props) {
  const { t } = useTranslation();
  return (
    <search className="varanda-search">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <Bar className="relative p-0">
          <Icon name="search" className="pointer-events-none absolute left-4.5 text-muted" />
          <input
            type="search"
            aria-label={t("search.label")}
            placeholder={t("search.placeholder")}
            autoComplete="off"
            enterKeyHint="go"
            disabled={disabled}
            value={query}
            onChange={(event) => onChange(event.target.value)}
            className="h-full w-full rounded-[inherit] pr-5 pl-13 text-lg"
          />
        </Bar>
      </form>
    </search>
  );
}
