import type { Page } from "@varanda/contract";
import { Plate } from "../components/index.ts";
import { ServerBlock } from "../servers/server-block.tsx";
import { useSettings } from "../settings/use-settings.ts";
import { useSurfaces } from "../surface/use-surfaces.ts";
import { headingId } from "./block-layout.ts";
import { GroupBlock } from "./group-block.tsx";
import { ServiceItem } from "./service-item.tsx";
import { useStatusOf } from "./use-statuses.ts";

export function PageView({ page }: { page: Page }) {
  const statusOf = useStatusOf();
  const surfaces = useSurfaces();
  const opensInNewTab = useSettings().data?.opensInNewTab;

  return (
    <div className="@container/groups">
      <div className="varanda-groups">
        {page.blocks.map((block) =>
          block.kind === "server" ? (
            <ServerBlock
              key={block.id}
              server={block}
              surface={surfaces.ofServer(block)}
              heading={
                <h2 id={headingId(block.id)} className="varanda-server-name">
                  {block.name}
                </h2>
              }
            />
          ) : (
            <GroupBlock
              key={block.id}
              group={block}
              surface={surfaces.ofGroup(block)}
              heading={
                <Plate as="h2" id={headingId(block.id)} className="varanda-group-name">
                  {block.name}
                </Plate>
              }
            >
              {block.services.map((service) => (
                <ServiceItem
                  key={service.id}
                  service={service}
                  status={statusOf(service.id)}
                  surface={surfaces.ofService(block, service)}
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
          ),
        )}
      </div>
    </div>
  );
}
