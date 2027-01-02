import { defaultHeader } from "@varanda/contract";
import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, expect, test, vi } from "vitest";
import { keepEditingToken } from "../editing.ts";
import { createQueryClient } from "../query-client.ts";
import { Screen, UnlockDialog } from "./index.ts";

// Missing from the test environment.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
  this.dispatchEvent(new Event("close"));
};

afterEach(() => {
  cleanup();
  keepEditingToken(undefined);
  vi.unstubAllGlobals();
});

function showScreen(answers: Record<string, () => Response> = {}) {
  const read: Record<string, () => Response> = {
    "/api/page": () => Response.json({ width: "normal", header: defaultHeader, blocks: [] }),
    ...answers,
  };
  vi.stubGlobal("fetch", (path: string) =>
    path in read ? Promise.resolve(read[path]?.()) : new Promise<Response>(() => {}),
  );
  const element = (
    <>
      <Screen name="page" top={{ parts: {} }}>
        <p>Content</p>
      </Screen>
      <UnlockDialog />
    </>
  );
  const client = createQueryClient();
  client.setQueryData(["access"], { state: "administrator", canLogOut: true });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={createMemoryRouter([{ path: "*", element }])} />
    </QueryClientProvider>,
  );
}

const findMenu = () => screen.findByRole("navigation", { hidden: true });
const queryMenu = () => screen.queryByRole("navigation", { hidden: true });

test("while editing is locked there is no menu, only the button that asks for the password", async () => {
  const unlock = vi.fn(() => Response.json({ token: "a token" }, { status: 201 }));
  unlock.mockReturnValueOnce(Response.json({ error: "wrong-password" }, { status: 401 }));
  showScreen({ "/api/editing": unlock });
  expect(queryMenu()).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Unlock editing" }));
  const dialog = screen.getByRole("dialog", { name: "Unlock editing" });
  const field = within(dialog).getByLabelText("Editing password");
  fireEvent.change(field, { target: { value: "wrong" } });
  fireEvent.submit(field);
  expect(await within(dialog).findByText("Wrong password.")).toBeTruthy();
  expect(queryMenu()).toBeNull();

  fireEvent.submit(field);

  // Closed, it has no accessible name to ask for, so the end-to-end test asks once it is open.
  const menu = await findMenu();
  expect(menu.getAttribute("aria-label")).toBe("Menu");
  expect(within(menu).getByRole("link", { name: "Settings", hidden: true })).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(sessionStorage.length).toBe(1);
});

test("logging out in the menu leaves only the button again", async () => {
  keepEditingToken("a token");
  showScreen({ "/api/editing": () => Response.json({}) });

  const menu = await findMenu();
  fireEvent.click(within(menu).getByRole("button", { name: "Log out", hidden: true }));

  expect(await screen.findByRole("button", { name: "Unlock editing" })).toBeTruthy();
  expect(queryMenu()).toBeNull();
  expect(sessionStorage.length).toBe(0);
});

test("the first thing to focus is a link that moves the focus to the content", () => {
  showScreen();
  const skip = screen.getByRole("link", { name: "Skip to content" });
  expect(document.querySelector("a[href], button, input, [tabindex]")).toBe(skip);

  fireEvent.click(skip);

  expect(document.activeElement).toBe(screen.getByRole("main"));
});
