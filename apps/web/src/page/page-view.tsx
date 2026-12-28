import type { Page } from "@varanda/contract";
import { useTranslation } from "react-i18next";

export function PageView({ page }: { page: Page }) {
  const { t } = useTranslation();
  if (page.groups.length === 0) return <p>{t("page.empty")}</p>;

  return page.groups.map((group) => (
    <section key={group.id} aria-labelledby={`group-${group.id}`}>
      <h2 id={`group-${group.id}`}>{group.name}</h2>
      <ul>
        {group.services.map((service) => (
          <li key={service.id}>
            <a href={service.url}>{service.name}</a>
          </li>
        ))}
      </ul>
    </section>
  ));
}
