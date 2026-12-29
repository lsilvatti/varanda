import { useQuery } from "@tanstack/react-query";
import type { City } from "@varanda/contract";
import { fetchWeather } from "../api.ts";

const intervalInMilliseconds = 5 * 60 * 1000;

/** Asks again while the tab is in sight. Null without a forecast recent enough to be true. */
export function useForecast(city: City) {
  const { latitude, longitude } = city;
  const { data, isError } = useQuery({
    queryKey: ["weather", latitude, longitude],
    queryFn: () => fetchWeather(city),
    refetchInterval: intervalInMilliseconds,
    staleTime: intervalInMilliseconds,
    retry: false,
  });
  return (!isError && data?.forecast) || null;
}
