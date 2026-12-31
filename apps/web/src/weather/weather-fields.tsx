import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { type City, type Header, languageSchema } from "@varanda/contract";
import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Link } from "react-router";
import { searchCities } from "../api.ts";
import {
  Button,
  CheckboxField,
  HelpText,
  InputField,
  LoadingText,
  ownUndo,
} from "../components/index.ts";
import { addressOf } from "../settings-address.ts";
import { ErrorMessage } from "../shell/index.ts";
import { useSettled } from "../use-settled.ts";

type Props = {
  weather: Header["weather"];
  /** The action tells which changes are undone together. */
  onChange: (values: Partial<Header["weather"]>, action: string) => void;
};

export function WeatherFields({ weather: { city, showsCityName }, onChange }: Props) {
  const { t, i18n } = useTranslation();
  const [typed, setTyped] = useState("");
  const text = useSettled(typed).trim();
  const search = useQuery({
    queryKey: ["cities", text, i18n.language],
    queryFn: () => searchCities(text, languageSchema.catch("en").parse(i18n.language)),
    // The source finds nothing with a single letter.
    enabled: text.length > 1,
    placeholderData: keepPreviousData,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });

  function choose(city: City) {
    onChange({ city }, "city");
    setTyped("");
  }

  return (
    <>
      <InputField
        type="search"
        {...ownUndo}
        label={t("weather.city")}
        help={city ? t("weather.chosen", { city: fullNameOf(city) }) : t("weather.choose")}
        value={typed}
        autoComplete="off"
        maxLength={100}
        onChange={(event) => setTyped(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          // Instead of closing the panel.
          event.preventDefault();
          const [first] = search.data?.cities ?? [];
          if (first && typed.trim() === text && !search.isPlaceholderData) choose(first);
        }}
      />
      {search.isLoading && <LoadingText>{t("app.loading")}</LoadingText>}
      {search.data && text.length > 1 && typed && (
        <Cities cities={search.data.cities} onChoose={choose} />
      )}
      <ErrorMessage error={search.error} />
      <HelpText>{t("weather.privacy")}</HelpText>
      <CheckboxField
        label={t("weather.showsCityName")}
        checked={showsCityName}
        onChange={(event) => onChange({ showsCityName: event.target.checked }, "showsCityName")}
      />
      <HelpText>
        <Trans
          i18nKey="weather.unitHelp"
          components={{
            settings: <Link to={addressOf("page")} viewTransition className="underline" />,
          }}
        />
      </HelpText>
    </>
  );
}

function Cities({ cities, onChoose }: { cities: City[]; onChoose: (city: City) => void }) {
  const { t } = useTranslation();
  if (cities.length === 0) return <HelpText role="status">{t("weather.noMatch")}</HelpText>;
  return (
    <ul aria-label={t("weather.results")} className="varanda-city-names">
      {cities.map((city) => (
        <li key={`${city.latitude},${city.longitude}`}>
          <Button onClick={() => onChoose(city)}>{fullNameOf(city)}</Button>
        </li>
      ))}
    </ul>
  );
}

const fullNameOf = ({ name, region, country }: City) =>
  [name, region, country].filter(Boolean).join(", ");
