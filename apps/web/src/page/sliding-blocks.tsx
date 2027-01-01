import type { Page } from "@varanda/contract";
import { Component, type ComponentProps, createRef } from "react";
import { classes } from "../components/index.ts";
import { motionTime } from "../motion.ts";

type Props = ComponentProps<"div"> & { page: Page };
type Point = { x: number; y: number };
type Places = Map<string, Point>;

/**
 * Holds the Blocks, and slides them and their Services to their new place when their order
 * or their sizes change.
 * A class, because only a class can look at the document right before React changes it.
 */
export class SlidingBlocks extends Component<Props> {
  private readonly root = createRef<HTMLDivElement>();
  private slides: Animation[] = [];

  override getSnapshotBeforeUpdate({ page }: Props) {
    if (arrangementOf(page) === arrangementOf(this.props.page) || motionTime("normal") === 0)
      return null;
    // While something still slides, this is where it is seen.
    return this.places();
  }

  override componentDidUpdate(_props: Props, _state: unknown, before: Places | null) {
    // Once the focus and the scrolling that follow the change are done, which need the final places.
    if (before) queueMicrotask(() => this.slideFrom(before));
  }

  override render() {
    const { page: _, className, ...props } = this.props;
    return <div {...props} ref={this.root} className={classes("varanda-groups", className)} />;
  }

  private items() {
    return [...(this.root.current?.querySelectorAll<HTMLElement>("[data-id]") ?? [])];
  }

  /** Measured from the Blocks as a whole, so that scrolling does not count as moving. */
  private places(): Places {
    const origin = this.root.current?.getBoundingClientRect();
    return new Map(
      this.items().map((item) => {
        const { left, top } = item.getBoundingClientRect();
        return [idOf(item), { x: left - (origin?.left ?? 0), y: top - (origin?.top ?? 0) }];
      }),
    );
  }

  private slideFrom(before: Places) {
    for (const slide of this.slides) slide.cancel();
    const after = this.places();
    const distanceOf = (id: string): Point => {
      const [from, to] = [before.get(id), after.get(id)];
      return from && to ? { x: from.x - to.x, y: from.y - to.y } : { x: 0, y: 0 };
    };
    this.slides = this.items().flatMap((item) => {
      const id = idOf(item);
      if (!before.has(id)) return [];
      const distance = distanceOf(id);
      // A Service already goes along with its Block.
      const block = item.parentElement?.closest<HTMLElement>("[data-id]");
      const shared = block ? distanceOf(idOf(block)) : { x: 0, y: 0 };
      const [x, y] = [distance.x - shared.x, distance.y - shared.y];
      if (Math.hypot(x, y) < 1) return [];
      return item.animate([{ translate: `${x}px ${y}px` }, { translate: "0px 0px" }], {
        duration: motionTime("normal"),
        easing: "ease-out",
      });
    });
  }
}

const idOf = (item: HTMLElement) => item.dataset.id ?? "";

const arrangementOf = ({ blocks }: Page) =>
  JSON.stringify(
    blocks.map((block) => [
      block.id,
      block.kind === "group"
        ? block.services.map(({ id, size, shownAs }) => [id, size, shownAs])
        : [],
    ]),
  );
