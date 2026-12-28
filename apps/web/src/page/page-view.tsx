import type { Page, Service, Status } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { StatusText } from "./status-text.tsx";
import { useStatuses } from "./use-statuses.ts";

export function PageView({ page }: { page: Page }) {
  const { t } = useTranslation();
  const statuses = useStatuses();
  if (page.groups.length === 0) {
    return <p className="self-start rounded-2xl bg-panel p-5">{t("page.empty")}</p>;
  }

  return (
    <div className="grid items-start gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
      {page.groups.map((group) => (
        <section key={group.id} aria-labelledby={`group-${group.id}`} className="min-w-0">
          <h2 id={`group-${group.id}`} className="mb-3 break-words font-semibold text-xl">
            {group.name}
          </h2>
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
  const isOffline = status?.state === "offline";
  return (
    <li
      className={`relative flex items-center gap-3.5 rounded-[1.25rem] p-4.5 ${isOffline ? "bg-offline text-on-offline" : "bg-panel"}`}
    >
      <span
        aria-hidden="true"
        className="flex size-11 flex-none items-center justify-center rounded-xl bg-sky font-bold text-2xl text-ink uppercase"
      >
        {Array.from(service.name)[0]}
      </span>
      <div className="min-w-0">
        {/* The link covers the whole Banner, while its text stays just the name. */}
        <a
          href={service.url}
          className="break-words font-semibold text-[1.375rem] leading-tight after:absolute after:inset-0 after:rounded-[1.25rem] hover:underline focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-ink focus-visible:after:outline-offset-2"
        >
          {service.name}
        </a>
        {status && (
          <p className={`text-sm ${isOffline ? "" : "text-muted"}`}>
            <StatusText status={status} />
          </p>
        )}
      </div>
    </li>
  );
}
