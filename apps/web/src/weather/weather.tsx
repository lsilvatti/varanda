import type { City, Forecast, Header } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { useMeasures } from "../use-measures.ts";
import { useForecast } from "./use-forecast.ts";
import { WeatherIcon } from "./weather-icon.tsx";

type Props = { city: City; showsCityName: Header["weather"]["showsCityName"] };

/** The weather of now. A click opens the details, which the browser closes as it does the menu. */
export function Weather({ city, showsCityName }: Props) {
  const { t } = useTranslation();
  const forecast = useForecast(city);
  return (
    <>
      <button
        type="button"
        popoverTarget="weather-details"
        aria-label={t("weather.title", { city: city.name })}
        aria-describedby="weather-now"
        className="varanda-weather"
      >
        <WeatherNow city={city} showsCityName={showsCityName} />
      </button>
      <div
        id="weather-details"
        popover="auto"
        role="dialog"
        aria-label={t("weather.title", { city: city.name })}
        className="varanda-weather-details"
      >
        <h2 className="varanda-weather-place">
          {[city.name, city.region].filter(Boolean).join(", ")}
        </h2>
        {forecast ? <Details forecast={forecast} /> : <p>{t("weather.missing")}</p>}
        <p className="varanda-weather-source">
          <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
            {t("weather.source")}
          </a>
        </p>
      </div>
    </>
  );
}

/** What the Header holds. By itself it does nothing, which is what the editor needs to show it. */
export function WeatherNow({ city, showsCityName }: Props) {
  const { t } = useTranslation();
  const measures = useMeasures();
  const now = useForecast(city)?.now;
  return (
    <span id="weather-now" className="varanda-weather-now">
      {/* Keeps its place, so that nothing moves when the forecast arrives. */}
      <span className="varanda-weather-icon">
        {now && <WeatherIcon condition={now.condition} isDay={now.isDay} />}
      </span>
      <span>
        <span className="varanda-weather-temperature">
          {now ? measures.temperature(now.temperature) : "–"}
        </span>
        {now && <span className="sr-only">{t(`weather.conditions.${now.condition}`)}</span>}
        {showsCityName && <span className="varanda-weather-city">{city.name}</span>}
      </span>
    </span>
  );
}

function Details({ forecast: { now, days } }: { forecast: Forecast }) {
  const { t, i18n } = useTranslation();
  const measures = useMeasures();
  const [today, ...next] = days;
  // At noon, so that no time zone makes it another day.
  const weekday = (date: string) =>
    new Intl.DateTimeFormat(i18n.language, { weekday: "long" }).format(new Date(`${date}T12:00`));
  return (
    <>
      <p>
        {t(`weather.conditions.${now.condition}`)}.{" "}
        {t("weather.feelsLike", { temperature: measures.temperature(now.apparentTemperature) })}
      </p>
      <table className="varanda-weather-days">
        <thead className="sr-only">
          <tr>
            <th scope="col">{t("weather.day")}</th>
            <th scope="col">{t("weather.condition")}</th>
            <th scope="col">{t("weather.rain")}</th>
            <th scope="col">{t("weather.highest")}</th>
            <th scope="col">{t("weather.lowest")}</th>
          </tr>
        </thead>
        <tbody>
          {[today, ...next].map(
            (day) =>
              day && (
                <tr key={day.date}>
                  <th scope="row">{day === today ? t("weather.today") : weekday(day.date)}</th>
                  <td title={t(`weather.conditions.${day.condition}`)}>
                    <WeatherIcon condition={day.condition} />
                    <span className="sr-only">{t(`weather.conditions.${day.condition}`)}</span>
                  </td>
                  <td title={t("weather.rain")}>
                    {day.rainPercent === null ? "–" : measures.percent(day.rainPercent)}
                  </td>
                  <td title={t("weather.highest")}>{measures.temperature(day.highest)}</td>
                  <td title={t("weather.lowest")}>{measures.temperature(day.lowest)}</td>
                </tr>
              ),
          )}
        </tbody>
      </table>
    </>
  );
}
