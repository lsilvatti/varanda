import type { Service, ServiceSize, Status } from "@varanda/contract";
import type { ComponentProps, CSSProperties } from "react";
import { ServiceIcon } from "../icons/service-icon.tsx";
import { ServiceIntegration } from "../integrations/service-integration.tsx";
import { useSettings } from "../settings/use-settings.ts";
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
}: Props) => {
  const settings = useSettings();
  const hasDot = status && settings.data?.statusShownAs === "dot";
  return (
    <li
      {...props}
      style={{ ...surface.style, ...place }}
      data-id={service.id}
      data-name={service.name}
      data-shown-as={service.shownAs}
      data-size={service.shownAs === "banner" ? size : undefined}
      data-status={status?.state}
      data-has-dot={hasDot || undefined}
      className="varanda-service varanda-surface"
    >
      <ServiceIcon
        service={service}
        isOffline={status?.state === "offline"}
        surroundings={surface.icon}
      />
      {hasDot && <span aria-hidden="true" className="varanda-service-dot" />}
      <div className="min-w-0 max-w-full">
        {children}
        {/* Waits for the settings, or a Tile would grow once they arrived. */}
        {status && !settings.isPending && (
          <p className="varanda-service-status">
            <StatusText status={status} isShort={service.shownAs === "tile"} hasDot={hasDot} />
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
};
