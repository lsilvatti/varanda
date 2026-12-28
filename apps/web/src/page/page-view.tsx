import type { Page, Service, Status } from "@varanda/contract";
import { Plate } from "../components/index.ts";
import { useSettings } from "../settings/use-settings.ts";
import { StatusText } from "./status-text.tsx";
import { useStatuses } from "./use-statuses.ts";

export function PageView({ page }: { page: Page }) {
  const statuses = useStatuses();

  return (
    <div className="varanda-groups grid items-start gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
      {page.groups.map((group) => (
        <section
          key={group.id}
          aria-labelledby={`group-${group.id}`}
          data-id={group.id}
          data-name={group.name}
          className="varanda-group min-w-0"
        >
          <Plate
            as="h2"
            id={`group-${group.id}`}
            className="varanda-group-name mb-3 font-semibold text-xl"
          >
            {group.name}
          </Plate>
          <ul className="flex flex-col gap-3">
            {group.services.map((service) => (
              <ServiceBanner
                key={service.id}
                service={service}
                status={statuses.data?.statuses.find(({ serviceId }) => serviceId === service.id)}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function ServiceBanner({ service, status }: { service: Service; status: Status | undefined }) {
  const opensInNewTab = useSettings().data?.opensInNewTab;
  const isOffline = status?.state === "offline";
  return (
    <li
      data-id={service.id}
      data-name={service.name}
      data-status={status?.state}
      className={`varanda-service relative flex items-center gap-3.5 rounded-[var(--varanda-panel-radius)] p-4.5 ${isOffline ? "bg-offline text-on-offline" : "bg-panel"}`}
    >
      <span
        aria-hidden="true"
        className="varanda-service-icon flex size-11 flex-none items-center justify-center rounded-[var(--varanda-control-radius)] bg-accent font-bold text-2xl text-on-accent uppercase"
      >
        {Array.from(service.name)[0]}
      </span>
      <div className="min-w-0">
        {/* The link covers the whole Banner, while its text stays just the name. */}
        <a
          href={service.url}
          target={opensInNewTab ? "_blank" : undefined}
          rel="noopener"
          className="varanda-service-name break-words font-semibold text-[1.375rem] leading-tight after:absolute after:inset-0 after:rounded-[var(--varanda-panel-radius)] hover:underline focus-visible:shadow-none focus-visible:outline-none focus-visible:after:-outline-offset-5 focus-visible:after:outline-2 focus-visible:after:outline-current"
        >
          {service.name}
        </a>
        {status && (
          <p className={`varanda-service-status text-sm ${isOffline ? "" : "text-muted"}`}>
            <StatusText status={status} />
          </p>
        )}
      </div>
    </li>
  );
}
