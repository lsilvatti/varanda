import type { Ref, RefObject } from "react";

/** Updates the component's own ref and passes the element to any ref given from outside. */
export function mergeRefs<T>(internal: RefObject<T | null>, external?: Ref<T>) {
  return (node: T | null) => {
    internal.current = node;
    if (typeof external === "function") external(node);
    else if (external) external.current = node;
  };
}
