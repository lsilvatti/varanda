import type { Page } from "@varanda/contract";
import { Plate } from "../components/index.ts";
import { useSettings } from "../settings/use-settings.ts";
import { GroupBlock, headingId } from "./group-block.tsx";
import { ServiceItem } from "./service-item.tsx";
import { useStatusOf } from "./use-statuses.ts";

export function PageView({ page }: { page: Page }) {
  const statusOf = useStatusOf();
  const opensInNewTab = useSettings().data?.opensInNewTab;

  return (
    <div className="@container/groups">
      <div className="varanda-groups">
        {page.groups.map((group) => (
          <GroupBlock
            key={group.id}
            group={group}
            heading={
              <Plate as="h2" id={headingId(group.id)} className="varanda-group-name">
                {group.name}
              </Plate>
            }
          >
            {group.services.map((service) => (
              <ServiceItem key={service.id} service={service} status={statusOf(service.id)}>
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
        ))}
      </div>
    </div>
  );
}
