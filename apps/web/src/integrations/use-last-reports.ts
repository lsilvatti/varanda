import { useQueries } from "@tanstack/react-query";
import type { IntegrationReport, Service } from "@varanda/contract";
import { useEffect } from "react";
import { z } from "zod";
import { fetchIntegrationReport } from "../api.ts";
import { recall, remember } from "../storage.ts";
import { integrationReportQueryKey } from "./use-integration-report.ts";

/** What the size of a Banner depends on. */
export type LastReport = {
  figures: string[];
  /** Null while no answer had a list. */
  hasRows: boolean | null;
};

const storageKey = "varanda-last-reports";
const storedSchema = z.record(
  z.string(),
  z.object({ figures: z.array(z.string()), hasRows: z.boolean().nullable() }),
);
const keyOf = ({ id, integration }: Service) => `${id} ${integration?.integrationId}`;

const partOf = ({ figures, list }: IntegrationReport): LastReport => ({
  figures: figures.map(({ id }) => id),
  hasRows: list && list.rows.length > 0,
});

/**
 * What each Integration last answered, without asking again: each Banner does that. It lasts from
 * one visit to the next, so that the Banners start with the size they had. An answer without the
 * list, as when the Service is offline, keeps what the one before it said.
 */
export function useLastReports(services: Service[]) {
  const asking = services.filter(({ shownAs, integration }) => shownAs === "banner" && integration);
  const answers = useQueries({
    queries: asking.map((service) => ({
      queryKey: integrationReportQueryKey(service.id, service.integration?.integrationId ?? ""),
      queryFn: () => fetchIntegrationReport(service.id),
      enabled: false,
      select: partOf,
    })),
  });
  const stored = recall(storageKey, storedSchema) ?? {};
  const known = Object.fromEntries(
    asking.flatMap((service, index) => {
      const key = keyOf(service);
      const [answer, before] = [answers[index]?.data, stored[key]];
      if (!answer) return before ? [[key, before]] : [];
      return [[key, { ...answer, hasRows: answer.hasRows ?? before?.hasRows ?? null }]];
    }),
  );
  const all = JSON.stringify({ ...stored, ...known });
  const isNew = all !== JSON.stringify(stored);
  useEffect(() => {
    if (isNew) remember(storageKey, JSON.parse(all));
  }, [all, isNew]);
  return (service: Service): LastReport | undefined => known[keyOf(service)];
}
