import {
  type citiesSchema,
  cityRequestSchema,
  weatherRequestSchema,
  type weatherSchema,
} from "@varanda/contract";
import { Router } from "express";
import type { z } from "zod";
import type { Weather } from "../../weather/weather.ts";
import { parseBody } from "./errors.ts";

export function createWeatherRoutes(weather: Weather) {
  const router = Router();

  router.get("/cities", async (request, response) => {
    const { search, language } = parseBody(cityRequestSchema, request.query);
    const cities = await weather.findCities(search, language);
    response.json({ cities } satisfies z.infer<typeof citiesSchema>);
  });

  // The place comes with the request, so that the editor can show it before it is saved.
  router.get("/weather", async (request, response) => {
    const forecast = await weather.getForecast(parseBody(weatherRequestSchema, request.query));
    response.json({ forecast } satisfies z.infer<typeof weatherSchema>);
  });

  return router;
}
