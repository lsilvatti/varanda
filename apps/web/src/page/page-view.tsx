import type { Page } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { StatusText } from "./status-text.tsx";
import { useStatuses } from "./use-statuses.ts";

export function PageView({ page }: { page: Page }) {
  const { t } = useTranslation();
  const statuses = useStatuses();
  if (page.groups.length === 0) return <p>{t("page.empty")}</p>;

  return page.groups.map((group) => (
    <section key={group.id} aria-labelledby={`group-${group.id}`}>
      <h2 id={`group-${group.id}`}>{group.name}</h2>
      <ul>
        {group.services.map((service) => {
          const status = statuses.data?.statuses.find(({ serviceId }) => serviceId === service.id);
          return (
            <li key={service.id}>
              <a href={service.url}>{service.name}</a>{" "}
              {status && (
                <small>
                  <StatusText status={status} />
                </small>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  ));
}
