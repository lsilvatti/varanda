import type { Service, Status } from "@varanda/contract";
import type { ComponentProps } from "react";
import { StatusText } from "./status-text.tsx";

type Props = ComponentProps<"li"> & {
  service: Service;
  status: Status | undefined;
};

/** A Banner or a Tile. The child is its name, as whatever happens when it is clicked. */
export const ServiceItem = ({ service, status, children, ...props }: Props) => (
  <li
    {...props}
    data-id={service.id}
    data-name={service.name}
    data-shown-as={service.shownAs}
    data-status={status?.state}
    className="varanda-service varanda-surface"
  >
    <span aria-hidden="true" className="varanda-service-icon">
      {Array.from(service.name)[0]}
    </span>
    <div className="min-w-0 max-w-full">
      {children}
      {status && (
        <p className="varanda-service-status">
          <StatusText status={status} isShort={service.shownAs === "tile"} />
        </p>
      )}
    </div>
  </li>
);
