import { useEffect, useEffectEvent, useState } from "react";
import type { Place } from "./page-order.ts";

export type Dragged = { kind: "block" | "service"; id: string; name: string };
type Point = { x: number; y: number };

/** Where it would go, and where to draw the line that says so. */
type Target = { place: Place; line: "left" | "right" | "above" | "below" | "inside" };

export type Drag = { dragged: Dragged; point: Point; target?: Target | undefined };

/** Near the bottom of the window, and near what stays at its top, dragging scrolls the page. */
const scrollEdge = 50;
const scrollStep = 12;

/**
 * Follows the pointer from a handle until it is released. Nothing moves until then: moving things
 * of different sizes under the pointer would keep changing what it points at.
 */
export function useDrag(onDrop: (dragged: Dragged, place: Place) => void) {
  const [drag, setDrag] = useState<Drag>();
  const dragged = drag?.dragged;
  const drop = useEffectEvent(() => {
    if (drag?.target) onDrop(drag.dragged, drag.target.place);
  });

  useEffect(() => {
    if (!dragged) return;
    let point: Point | undefined;
    let frame = requestAnimationFrame(scrollNearEdge);

    function follow() {
      if (!dragged || !point) return;
      const target = targetAt(dragged, point);
      const next = { dragged, point };
      // Between two Blocks, the last place is still the one meant.
      setDrag((current) => current && { ...next, target: target ?? current.target });
    }
    function scrollNearEdge() {
      const distance = point && stepAt(point);
      if (distance) {
        window.scrollBy(0, distance);
        follow();
      }
      frame = requestAnimationFrame(scrollNearEdge);
    }
    const end = () => setDrag(undefined);

    const events = new AbortController();
    const { signal } = events;
    window.addEventListener(
      "pointermove",
      ({ clientX, clientY }) => {
        point = { x: clientX, y: clientY };
        follow();
      },
      { signal },
    );
    window.addEventListener(
      "pointerup",
      () => {
        drop();
        end();
      },
      { signal },
    );
    window.addEventListener("pointercancel", end, { signal });
    window.addEventListener("keydown", ({ key }) => key === "Escape" && end(), { signal });
    return () => {
      cancelAnimationFrame(frame);
      events.abort();
    };
  }, [dragged]);

  return {
    drag,
    start: (dragged: Dragged, point: Point) => setDrag({ dragged, point }),
  };
}

function stepAt({ y }: Point) {
  const top = document.querySelector(".varanda-header")?.getBoundingClientRect().bottom ?? 0;
  if (y < top + scrollEdge) return -scrollStep;
  return y > window.innerHeight - scrollEdge ? scrollStep : 0;
}

function targetAt({ kind }: Dragged, point: Point): Target | undefined {
  const under = document.elementFromPoint(point.x, point.y);
  if (kind === "block") {
    const block = under?.closest<HTMLElement>(".varanda-block");
    return block ? besides(block, point) : undefined;
  }
  const group = under?.closest<HTMLElement>(".varanda-group");
  if (!group) return;
  const service = under?.closest<HTMLElement>(".varanda-service");
  return service
    ? besides(service, point)
    : { place: { id: group.dataset.id ?? "", side: "end" }, line: "inside" };
}

/** Before or after it, by the half the pointer is on. */
export function besides(element: HTMLElement, { x, y }: Point): Target {
  const { left, top, width, height } = element.getBoundingClientRect();
  // In the matrix of a Group, Services are also piled beside a taller one. See page.css.
  const isStacked = getComputedStyle(element).getPropertyValue("--service-flow") === "stacked";
  // When nothing fits beside it, the others come above and below.
  const isAlone = width > (element.parentElement?.offsetWidth ?? 0) * 0.75;
  const isVertical = isStacked || isAlone;
  const isPast = isVertical ? y > top + height / 2 : x > left + width / 2;
  return {
    place: { id: element.dataset.id ?? "", side: isPast ? "after" : "before" },
    line: isVertical ? (isPast ? "below" : "above") : isPast ? "right" : "left",
  };
}
