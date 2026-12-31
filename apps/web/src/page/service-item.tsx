import type { Service, Status } from "@varanda/contract";
import type { ComponentProps } from "react";
import { ServiceIcon } from "../icons/service-icon.tsx";
import { ServiceIntegration } from "../integrations/service-integration.tsx";
import type { ServiceSurface } from "../surface/use-surfaces.ts";
import { StatusText } from "./status-text.tsx";

type Props = ComponentProps<"li"> & {
  service: Service;
  status: Status | undefined;
  surface: ServiceSurface;
  /** Passed by the editor, where the Integration may not be saved yet. */
  isSaved?: boolean;
};

/** A Banner or a Tile. The child is its name, as whatever happens when it is clicked. */
export const ServiceItem = ({ service, status, surface, isSaved, children, ...props }: Props) => (
  <li
    {...props}
    style={surface.style}
    data-id={service.id}
    data-name={service.name}
    data-shown-as={service.shownAs}
    data-status={status?.state}
    className="varanda-service varanda-surface"
  >
    <ServiceIcon
      service={service}
      isOffline={status?.state === "offline"}
      surroundings={surface.icon}
    />
    <div className="min-w-0 max-w-full">
      {children}
      {status && (
        <p className="varanda-service-status">
          <StatusText status={status} isShort={service.shownAs === "tile"} />
        </p>
      )}
    </div>
    {service.shownAs === "banner" && service.integration && (
      <ServiceIntegration service={service} isSaved={isSaved} />
    )}
  </li>
);
