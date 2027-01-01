import { cleanup, render } from "@testing-library/react";
import { defaultHeader, type Page } from "@varanda/contract";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { newGroup, newService } from "./page-changes.ts";
import { SlidingBlocks } from "./sliding-blocks.tsx";

type Spot = { left: number; top: number };
let spots: Record<string, Spot>;
let slides: Record<string, string>;
let canceled: string[];

const idOf = (element: Element) => element.getAttribute("data-id") ?? "root";

beforeEach(() => {
  document.documentElement.style.setProperty("--varanda-motion-normal", "200ms");
  spots = { root: { left: 0, top: 0 } };
  slides = {};
  canceled = [];
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const { left = 0, top = 0 } = spots[idOf(this)] ?? {};
    return new DOMRect(left, top, 10, 10);
  });
  Element.prototype.animate = function (this: Element, keyframes) {
    const id = idOf(this);
    slides[id] = String((keyframes as Keyframe[])[0]?.translate);
    return { cancel: () => canceled.push(id) } as unknown as Animation;
  };
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.documentElement.style.removeProperty("--varanda-motion-normal");
  Reflect.deleteProperty(Element.prototype, "animate");
});

const service = (id: string) => ({ ...newService(), id });
const group = (id: string, ...services: string[]) => ({
  ...newGroup(),
  id,
  services: services.map(service),
});
const pageOf = (...blocks: Page["blocks"]): Page => ({
  width: "normal",
  header: defaultHeader,
  blocks,
});

const drawn = (page: Page) => (
  <SlidingBlocks page={page}>
    {page.blocks.map((block) => (
      <section key={block.id} data-id={block.id}>
        {block.kind === "group" &&
          block.services.map(({ id }) => <article key={id} data-id={id} />)}
      </section>
    ))}
  </SlidingBlocks>
);

/** Draws one Page, then another whose things stand in other places. */
async function change(from: Page, to: Page, moved: Record<string, Spot>) {
  const { rerender } = render(drawn(from));
  await goOnTo(rerender, to, moved);
  return rerender;
}

async function goOnTo(
  rerender: ReturnType<typeof render>["rerender"],
  to: Page,
  moved: Record<string, Spot>,
) {
  rerender(drawn(to));
  // The new places are looked up only once everything else that follows the change is done.
  spots = { ...spots, ...moved };
  await Promise.resolve();
}

test("what changed place starts from where it was, and the rest stays still", async () => {
  spots = { ...spots, a: { left: 0, top: 0 }, b: { left: 100, top: 0 }, c: { left: 200, top: 0 } };
  await change(
    pageOf(group("a"), group("b"), group("c")),
    pageOf(group("b"), group("a"), group("c")),
    { b: { left: 0, top: 0 }, a: { left: 100, top: 0 } },
  );
  expect(slides).toEqual({ a: "-100px 0px", b: "100px 0px" });
});

test("a Service does not add the movement of its Group to its own", async () => {
  spots = { ...spots, a: { left: 0, top: 0 }, x: { left: 5, top: 5 }, b: { left: 100, top: 0 } };
  await change(pageOf(group("a", "x"), group("b")), pageOf(group("b"), group("a", "x")), {
    a: { left: 100, top: 0 },
    x: { left: 105, top: 5 },
    b: { left: 0, top: 0 },
  });
  expect(slides).toEqual({ a: "-100px 0px", b: "100px 0px" });
});

test("a Service that goes to another Group comes from the old one", async () => {
  spots = { ...spots, a: { left: 0, top: 0 }, x: { left: 5, top: 5 }, b: { left: 100, top: 0 } };
  await change(pageOf(group("a", "x"), group("b")), pageOf(group("a"), group("b", "x")), {
    x: { left: 105, top: 5 },
  });
  expect(slides).toEqual({ x: "-100px 0px" });
});

test("scrolling meanwhile does not count as moving, and what is new appears in place", async () => {
  spots = { ...spots, a: { left: 0, top: 50 } };
  await change(pageOf(group("a")), pageOf(group("a"), group("new")), {
    root: { left: 0, top: -300 },
    a: { left: 0, top: -250 },
    new: { left: 100, top: -250 },
  });
  expect(slides).toEqual({});
});

test("moving again ends the first slide before the new place is looked up", async () => {
  spots = { ...spots, a: { left: 0, top: 0 }, b: { left: 100, top: 0 } };
  const [first, second] = [pageOf(group("a"), group("b")), pageOf(group("b"), group("a"))];
  const rerender = await change(first, second, {
    a: { left: 100, top: 0 },
    b: { left: 0, top: 0 },
  });
  // Halfway there.
  spots = { ...spots, a: { left: 40, top: 0 }, b: { left: 60, top: 0 } };
  await goOnTo(rerender, first, { a: { left: 0, top: 0 }, b: { left: 100, top: 0 } });
  expect(canceled.sort()).toEqual(["a", "b"]);
  expect(slides).toEqual({ a: "40px 0px", b: "-40px 0px" });
});

test("a change that keeps the order moves nothing, as pulling an edge", async () => {
  spots = { ...spots, a: { left: 0, top: 0 }, b: { left: 100, top: 0 } };
  await change(pageOf(group("a"), group("b")), pageOf({ ...group("a"), columns: 6 }, group("b")), {
    b: { left: 200, top: 0 },
  });
  expect(slides).toEqual({});
});

test("nothing slides for whoever wants less motion", async () => {
  document.documentElement.style.setProperty("--varanda-motion-normal", "0s");
  spots = { ...spots, a: { left: 0, top: 0 }, b: { left: 100, top: 0 } };
  await change(pageOf(group("a"), group("b")), pageOf(group("b"), group("a")), {
    a: { left: 100, top: 0 },
    b: { left: 0, top: 0 },
  });
  expect(slides).toEqual({});
});

test.each([{ size: "large" }, { shownAs: "tile" }] as const)(
  "a Service that becomes %o lets the others slide",
  async (change_) => {
    spots = { ...spots, a: { left: 0, top: 0 }, x: { left: 0, top: 0 }, y: { left: 100, top: 0 } };
    const [before, after] = [group("a", "x", "y"), group("a", "x", "y")];
    after.services = after.services.map((one) => (one.id === "x" ? { ...one, ...change_ } : one));
    await change(pageOf(before), pageOf(after), { y: { left: 0, top: 50 } });
    expect(slides).toEqual({ y: "100px -50px" });
  },
);
