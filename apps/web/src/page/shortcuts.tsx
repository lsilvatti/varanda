import { groupsOf, type Page } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { ServiceIcon } from "../icons/service-icon.tsx";
import { useSettings } from "../settings/use-settings.ts";
import { useSurfaces } from "../surface/use-surfaces.ts";
import { useStatusText } from "./status-text.tsx";
import { useStatusOf } from "./use-statuses.ts";

export const shortcutsOf = (page: Page) =>
  groupsOf(page)
    .flatMap(({ services }) => services)
    .filter(({ isShortcut }) => isShortcut);

/** Small links to some of the Services, in the order of the Page. */
export function Shortcuts({ page }: { page: Page }) {
  const { t } = useTranslation();
  const surroundings = useSurfaces().ofHeader(page.header).shortcutIcon;
  const statusOf = useStatusOf();
  const statusText = useStatusText();
  const opensInNewTab = useSettings().data?.opensInNewTab;
  return (
    <ul aria-label={t("header.parts.shortcuts")} className="varanda-shortcuts">
      {shortcutsOf(page).map((service) => {
        const { id, name, url } = service;
        const status = statusOf(id);
        const label = status ? `${name}: ${statusText(status)}` : name;
        return (
          <li key={id}>
            <a
              href={url}
              target={opensInNewTab ? "_blank" : undefined}
              rel="noopener"
              title={label}
              aria-label={label}
              data-name={name}
              data-status={status?.state}
              className="varanda-shortcut"
            >
              <ServiceIcon
                service={service}
                isOffline={status?.state === "offline"}
                surroundings={surroundings}
              />
            </a>
          </li>
        );
      })}
    </ul>
  );
}
