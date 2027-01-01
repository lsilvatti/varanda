import type { Service, ServiceSize, Status } from "@varanda/contract";
import type { ComponentProps, CSSProperties } from "react";
import { ServiceIcon } from "../icons/service-icon.tsx";
import { ServiceIntegration } from "../integrations/service-integration.tsx";
import type { ServiceSurface } from "../surface/use-surfaces.ts";
import { StatusText } from "./status-text.tsx";

type Props = ComponentProps<"li"> & {
  service: Service;
  status: Status | undefined;
  surface: ServiceSurface;
  /** Of its Banner. A Tile has only one. */
  size: ServiceSize;
  /** In the matrix of its Group. */
  place?: CSSProperties | undefined;
  /** Passed by the editor, where the Integration may not be saved yet. */
  isSaved?: boolean;
};

/** A Banner or a Tile. The child is its name, as whatever happens when it is clicked. */
export const ServiceItem = ({
  service,
  status,
  surface,
  size,
  place,
  isSaved,
  children,
  ...props
}: Props) => (
  <li
    {...props}
    style={{ ...surface.style, ...place }}
    data-id={service.id}
    data-name={service.name}
    data-shown-as={service.shownAs}
    data-size={service.shownAs === "banner" ? size : undefined}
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
    {service.shownAs === "banner" && service.integration && size !== "small" && (
      <ServiceIntegration
        service={service}
        size={size}
        isOffline={status?.state === "offline"}
        isSaved={isSaved}
      />
    )}
  </li>
);
