import { useQuery } from "@tanstack/react-query";
import type { Statuses } from "@varanda/contract";
import { fetchStatuses } from "../api.ts";

const usualInterval = 30_000;
/** Shows the first result of a new Service soon after it arrives. */
const intervalWhileUnknown = 5_000;

export const statusesQueryKey = ["statuses"];

const useStatuses = () =>
  useQuery({
    queryKey: statusesQueryKey,
    queryFn: fetchStatuses,
    refetchInterval: ({ state }) => (hasUnknown(state.data) ? intervalWhileUnknown : usualInterval),
  });

export function useStatusOf() {
  const statuses = useStatuses().data?.statuses;
  return (serviceId: string) => statuses?.find((status) => status.serviceId === serviceId);
}

const hasUnknown = (data: Statuses | undefined) =>
  data?.statuses.some(({ state }) => state === "unknown") ?? false;
