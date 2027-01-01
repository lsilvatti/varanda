import type { Group, Page, Server } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { classes, Plate } from "../components/index.ts";
import { ServerBlock } from "../servers/server-block.tsx";
import { useServerReport } from "../servers/use-server-report.ts";
import { useSettings } from "../settings/use-settings.ts";
import { type GroupSurface, useSurfaces } from "../surface/use-surfaces.ts";
import { headingId } from "./block-layout.ts";
import { CollapsibleHeading } from "./collapsible-heading.tsx";
import { GroupBlock } from "./group-block.tsx";
import { ServiceItem } from "./service-item.tsx";
import { useCollapsed } from "./use-collapsed.ts";
import { useServiceGrid } from "./use-service-grid.ts";
import { useStatusOf } from "./use-statuses.ts";

type Props = {
  page: Page;
  /** What was found must be seen, so nothing is collapsed meanwhile. */
  isSearching?: boolean;
};

export function PageView({ page, isSearching = false }: Props) {
  const statusOf = useStatusOf();
  const surfaces = useSurfaces();
  const placed = useServiceGrid(page);
  const opensInNewTab = useSettings().data?.opensInNewTab;
  const collapsed = useCollapsed();

  return (
    <div className="@container/groups">
      <div className="varanda-groups">
        {page.blocks.map((block) => {
          const { id } = block;
          const collapse: Collapse | undefined =
            block.isCollapsible && !isSearching
              ? { isCollapsed: collapsed.isCollapsed(id), onToggle: () => collapsed.toggle(id) }
              : undefined;
          if (block.kind === "server") {
            return (
              <ServerBlock
                key={id}
                server={block}
                surface={surfaces.ofServer(block)}
                isCollapsed={collapse?.isCollapsed}
                heading={<ServerHeading server={block} collapse={collapse} />}
              />
            );
          }
          const groupSurface = surfaces.ofGroup(block);
          return (
            <GroupBlock
              key={id}
              group={block}
              surface={groupSurface}
              isCollapsed={collapse?.isCollapsed}
              heading={<GroupHeading group={block} surface={groupSurface} collapse={collapse} />}
            >
              {placed(block).map(({ service, size, place }) => (
                <ServiceItem
                  key={service.id}
                  service={service}
                  status={statusOf(service.id)}
                  surface={surfaces.ofService(block, service)}
                  size={size}
                  place={place}
                >
                  <a
                    href={service.url}
                    target={opensInNewTab ? "_blank" : undefined}
                    rel="noopener"
                    className="varanda-service-name"
                  >
                    {service.name}
                  </a>
                </ServiceItem>
              ))}
            </GroupBlock>
          );
        })}
      </div>
    </div>
  );
}

type Collapse = { isCollapsed: boolean; onToggle: () => void };

type GroupHeadingProps = { group: Group; surface: GroupSurface; collapse: Collapse | undefined };

function GroupHeading({ group, surface, collapse }: GroupHeadingProps) {
  const { t } = useTranslation();
  const statusOf = useStatusOf();
  const { id, name, services } = group;
  const { nameSurface } = surface;
  const surfaceClass = nameSurface && "varanda-surface";
  if (!collapse) {
    return (
      <Plate
        as="h2"
        id={headingId(id)}
        style={nameSurface}
        className={classes("varanda-group-name", surfaceClass)}
      >
        {name}
      </Plate>
    );
  }
  const offline = services.filter((service) => statusOf(service.id)?.state === "offline").length;
  return (
    <CollapsibleHeading
      {...collapse}
      name={name}
      problem={offline > 0 ? t("status.offlineCount", { count: offline }) : undefined}
      style={nameSurface}
      className={classes("varanda-plate", surfaceClass)}
    >
      <h2 id={headingId(id)} className="varanda-group-name">
        {name}
      </h2>
    </CollapsibleHeading>
  );
}

type ServerHeadingProps = { server: Server; collapse: Collapse | undefined };

function ServerHeading({ server, collapse }: ServerHeadingProps) {
  const { t } = useTranslation();
  const opensInNewTab = useSettings().data?.opensInNewTab;
  const { state } = useServerReport(server);
  const { id, name, url } = server;
  const heading = (
    <h2 id={headingId(id)} className="varanda-server-name">
      {url ? (
        <a href={url} target={opensInNewTab ? "_blank" : undefined} rel="noopener">
          {name}
        </a>
      ) : (
        name
      )}
    </h2>
  );
  if (!collapse) return heading;
  return (
    <CollapsibleHeading
      {...collapse}
      name={name}
      problem={state === "offline" ? t("status.offlineShort") : undefined}
    >
      {heading}
    </CollapsibleHeading>
  );
}
