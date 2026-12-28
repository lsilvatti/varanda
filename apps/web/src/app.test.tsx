import "./i18n.ts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "./app.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderWithResponses(...responses: Response[]) {
  const fetch = vi.fn();
  for (const response of responses) fetch.mockResolvedValueOnce(response);
  vi.stubGlobal("fetch", fetch);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <App />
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
