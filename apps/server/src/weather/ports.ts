import type { City, Forecast, Language } from "@varanda/contract";

export type Place = Pick<City, "latitude" | "longitude">;

/** Both reject when it cannot be reached. */
export interface WeatherSource {
  /** The best matches first. */
  findCities(name: string, language: Language): Promise<City[]>;
  readForecast(place: Place): Promise<Forecast>;
}
