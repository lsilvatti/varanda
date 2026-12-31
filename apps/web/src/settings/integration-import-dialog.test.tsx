import "../i18n.ts";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { IntegrationFile } from "@varanda/contract";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { ApiError } from "../api.ts";
import { IntegrationImportDialog } from "./integration-import-dialog.tsx";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (value = "") {
    this.open = false;
    this.returnValue = value;
    this.dispatchEvent(new Event("close"));
  };
});

afterEach(cleanup);

const sampleFile: IntegrationFile = {
  integrationFormat: 1,
  name: "Jellyfin",
  key: { kind: "header", name: "X-Emby-Token", pattern: "Bearer {key}" },
  extraFields: [
    {
      name: "libraryId",
      label: { en: "Library", pt: "Biblioteca" },
      help: { en: "Optional library filter.", pt: "Filtro opcional de biblioteca." },
      default: "main",
    },
  ],
  routes: [
    { name: "counts", path: "/Items/Counts?parentId={libraryId}" },
    { name: "sessions", path: "/Sessions" },
  ],
  figures: [
    {
      id: "movies",
      description: { en: "Movies", pt: "Filmes" },
      expression: "counts.MovieCount",
      unit: "number",
    },
  ],
  list: {
    rows: "sessions[?NowPlayingItem]",
    title: "NowPlayingItem.Name",
    detail: "UserName",
    progress: "PlayState.PositionTicks / NowPlayingItem.RunTimeTicks",
    progressScale: "fraction",
  },
};

test("shows collision rename, key placement, extra fields, uncollapsed routes, GET warning and collapsed JMESPath expressions", () => {
  const onAccept = vi.fn();
  const onClose = vi.fn();
  const { container } = render(
    <IntegrationImportDialog
      file={sampleFile}
      existingNames={["Jellyfin"]}
      onAccept={onAccept}
      onClose={onClose}
    />,
  );

  // Summary and collision rename
  expect(container.querySelector(".varanda-import-summary")?.textContent).toContain("Jellyfin");
  expect(
    screen.getByText("Another Integration already has this name. It will be saved as Jellyfin 2."),
  ).toBeTruthy();
  expect(
    screen.getByText(
      "It will be saved as Imported. Nothing is contacted until you test it or attach it to a Service.",
    ),
  ).toBeTruthy();

  // Explicit GET-action warning in warnings callout
  const warnings = container.querySelector(".varanda-import-warnings");
  expect(warnings).not.toBeNull();
  expect(warnings?.textContent).toContain(
    "Varanda sends only GET requests, but it cannot tell whether a GET route on a Service triggers an action.",
  );

  // Key placement
  expect(screen.getByText("Header X-Emby-Token: Bearer {key}")).toBeTruthy();

  // Extra fields with label, placeholder, help and default
  expect(screen.getByText("Library")).toBeTruthy();
  expect(screen.getByText("{libraryId}")).toBeTruthy();
  expect(screen.getByText("Optional library filter.")).toBeTruthy();
  expect(screen.getByText("Default: main")).toBeTruthy();

  // Every route path plainly visible and outside any <details>
  for (const path of ["/Items/Counts?parentId={libraryId}", "/Sessions"]) {
    const code = screen.getByText(path);
    expect(code.closest("details")).toBeNull();
  }

  // Figures and list summary
  expect(screen.getByText("Included")).toBeTruthy();
  expect(screen.getByText("Reads title, detail, and progress for each row.")).toBeTruthy();

  // Raw expressions inside a closed Disclosure
  const details = container.querySelector<HTMLDetailsElement>("details.varanda-disclosure");
  expect(details).not.toBeNull();
  expect(details?.open).toBe(false);
  expect(details?.textContent).toContain("counts.MovieCount");
  expect(details?.textContent).toContain("sessions[?NowPlayingItem]");
  expect(details?.textContent).toContain("NowPlayingItem.Name");

  // Never calls any Integration "safe" or "verified"
  const fullText = container.textContent ?? "";
  expect(fullText).not.toMatch(/\b(safe|verified)\b/i);

  // Explicit acceptance calls onAccept with the file
  fireEvent.click(screen.getByRole("button", { name: "Import Integration" }));
  expect(onAccept).toHaveBeenCalledWith(sampleFile);
});

test("canceling discards the import without calling onAccept", () => {
  const onAccept = vi.fn();
  const onClose = vi.fn();
  render(
    <IntegrationImportDialog
      file={{
        ...sampleFile,
        name: "Simple",
        key: { kind: "query", name: "apikey" },
        extraFields: [],
        list: undefined,
      }}
      existingNames={["Jellyfin"]}
      onAccept={onAccept}
      onClose={onClose}
    />,
  );

  expect(screen.queryByText(/already has this name/)).toBeNull();
  expect(screen.getByText("Query parameter apikey")).toBeTruthy();
  expect(screen.getByText("Not included")).toBeTruthy();

  const dialog = screen.getByRole<HTMLDialogElement>("dialog", { name: "Review Integration File" });
  const closeSpy = vi.spyOn(dialog, "close");

  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(closeSpy).toHaveBeenCalledOnce();
  expect(onClose).toHaveBeenCalledOnce();
  expect(onAccept).not.toHaveBeenCalled();
});

test("shows server errors in the fixed dialog footer when saving the imported Integration fails", () => {
  const { container } = render(
    <IntegrationImportDialog
      file={{ ...sampleFile, key: { kind: "none" } }}
      existingNames={[]}
      error={new ApiError("integration-file-not-accepted")}
      onAccept={vi.fn()}
      onClose={vi.fn()}
    />,
  );

  const alert = screen.getByRole("alert");
  expect(alert.textContent).toContain("This is not a Varanda Integration File");
  expect(container.querySelector(".varanda-dialog-footer")?.contains(alert)).toBe(true);
  expect(container.querySelector(".varanda-dialog-body")?.contains(alert)).toBe(false);
});
