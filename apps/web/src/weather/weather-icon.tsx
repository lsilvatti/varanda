import type { WeatherCondition } from "@varanda/contract";
import type { ComponentProps } from "react";
import { Icon } from "../components/index.ts";

type Name = ComponentProps<typeof Icon>["name"];

const drawings: Record<WeatherCondition, Name> = {
  clear: "sun",
  "partly-cloudy": "cloudSun",
  cloudy: "cloud",
  fog: "fog",
  drizzle: "drizzle",
  rain: "rain",
  snow: "snow",
  thunderstorm: "thunderstorm",
};
const atNight: Partial<typeof drawings> = { clear: "moon", "partly-cloudy": "cloudMoon" };

type Props = { condition: WeatherCondition; isDay?: boolean };

export const WeatherIcon = ({ condition, isDay = true }: Props) => (
  <Icon name={(!isDay && atNight[condition]) || drawings[condition]} />
);
