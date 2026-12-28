import "./i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "./app.tsx";
import { createQueryClient } from "./query-client.ts";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderWithResponses(...responses: Response[]) {
  const fetch = vi.fn();
  for (const response of responses) fetch.mockResolvedValueOnce(response);
  vi.stubGlobal("fetch", fetch);
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { retry: false } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

test("recovers from a server failure when the person tries again", async () => {
  renderWithResponses(
    Response.json({ error: "internal-error" }, { status: 500 }),
    Response.json({ state: "logged-out" }),
  );

  fireEvent.click(await screen.findByRole("button", { name: "Try again" }));

  expect(await screen.findByLabelText("Password")).toBeTruthy();
});

test("explains why a login was refused", async () => {
  renderWithResponses(
    Response.json({ state: "logged-out" }),
    Response.json({ error: "wrong-password" }, { status: 401 }),
  );

  fireEvent.change(await screen.findByLabelText("Password"), { target: { value: "guess" } });
  fireEvent.click(screen.getByRole("button", { name: "Log in" }));

  expect((await screen.findByRole("alert")).textContent).toBe("Wrong password.");
});

test("returns to login when the session ends while the page is open", async () => {
  renderWithResponses(
    Response.json({ state: "administrator" }),
    Response.json({ groups: [] }),
    Response.json({ error: "not-logged-in" }, { status: 401 }),
  );

  fireEvent.click(await screen.findByRole("button", { name: "Edit page" }));
  fireEvent.change(screen.getByLabelText("Group name"), { target: { value: "Media" } });
  fireEvent.click(screen.getByRole("button", { name: "Add Group" }));

  expect(await screen.findByLabelText("Password")).toBeTruthy();
});
