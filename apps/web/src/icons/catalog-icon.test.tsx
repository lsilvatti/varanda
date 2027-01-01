import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { CatalogIcon } from "./catalog-icon.tsx";

afterEach(cleanup);

test("renders the built-in line icon when no Dashboard Icon query or stored icon is given", () => {
  const { container } = render(<CatalogIcon fallback="group" />);
  expect(container.querySelector("svg")).not.toBeNull();
  expect(container.querySelector("img")).toBeNull();
});

test("shows the Dashboard Icon preview once it loads and keeps the line icon on error", () => {
  const { container, rerender } = render(<CatalogIcon iconQuery="jellyfin" fallback="play" />);
  const badge = container.querySelector(".varanda-catalog-icon");
  const img = container.querySelector("img");
  expect(img?.getAttribute("src")).toBe("/api/icons/jellyfin");
  expect(img?.hidden).toBe(true);
  expect(container.querySelector("svg")).not.toBeNull();
  expect(badge?.hasAttribute("data-has-image")).toBe(false);

  if (img) fireEvent.load(img);
  expect(img?.hidden).toBe(false);
  expect(container.querySelector("svg")).toBeNull();
  expect(badge?.getAttribute("data-has-image")).toBe("true");

  rerender(<CatalogIcon iconQuery="unknown-app" fallback="puzzle" />);
  const nextImg = container.querySelector("img");
  expect(nextImg?.getAttribute("src")).toBe("/api/icons/unknown-app");
  if (nextImg) fireEvent.error(nextImg);
  expect(container.querySelector("img")).toBeNull();
  expect(container.querySelector("svg")).not.toBeNull();
  expect(badge?.hasAttribute("data-has-image")).toBe(false);
});

test("prefers the Service's stored icon and picks its dark-surface version when needed", () => {
  const stored = { imageId: "light-id", onDarkImageId: "dark-id" };
  const { container, rerender } = render(
    <CatalogIcon storedIcon={stored} iconQuery="jellyfin" fallback="play" isOnDark={false} />,
  );
  expect(container.querySelector("img")?.getAttribute("src")).toBe("/api/images/light-id");
  expect(container.querySelector("svg")).toBeNull();

  rerender(<CatalogIcon storedIcon={stored} iconQuery="jellyfin" fallback="play" isOnDark />);
  expect(container.querySelector("img")?.getAttribute("src")).toBe("/api/images/dark-id");
});
