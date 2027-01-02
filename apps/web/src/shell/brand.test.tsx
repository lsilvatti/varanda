import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { type Appearance, defaultIdentity, type Theme } from "@varanda/contract";
import { expect, test } from "vitest";
import { cobogoOpenings } from "../theme/cobogo-block.ts";
import { Brand } from "./brand.tsx";

const themeWith = (background: Theme["background"]): Theme => ({
  id: "3f2b8c1e-5d4a-4f6b-8a7c-000000000001",
  name: "Porch",
  scheme: "light",
  primaryColor: "#336633",
  accentColor: "#cc8844",
  background,
  blurInPixels: 0,
  headerSurface: {},
  groupSurface: {},
  serviceSurface: {},
  serverSurface: {},
});

function openingsOfSymbol(theme: Theme) {
  const appearance: Appearance = {
    identity: defaultIdentity,
    customCss: [],
    choice: { themeId: theme.id, changesWithTime: false, changes: [] },
    themes: [theme],
  };
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  queryClient.setQueryData(["appearance"], appearance);
  const { container } = render(
    <QueryClientProvider client={queryClient}>
      <Brand />
    </QueryClientProvider>,
  );
  return [...container.querySelectorAll("path")].map((path) => path.getAttribute("d"));
}

const pathsOf = (pattern: keyof typeof cobogoOpenings) =>
  cobogoOpenings[pattern].map(({ path }) => path);

test("the symbol is a block of the wall of the Theme", () => {
  const theme = themeWith({ kind: "cobogo", color: "#efdfbf", pattern: "woven" });
  expect(openingsOfSymbol(theme)).toEqual(pathsOf("woven"));
});

test("the symbol is the default block over any other background", () => {
  const theme = themeWith({ kind: "color", color: "#efdfbf" });
  expect(openingsOfSymbol(theme)).toEqual(pathsOf("flower"));
});
