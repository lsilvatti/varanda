import "./i18n.ts";
import "./main.css";
import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { App } from "./app.tsx";
import { applyRememberedPageWidth } from "./page/page-width.ts";
import { createQueryClient } from "./query-client.ts";
import { applyRememberedAppearance } from "./theme/use-appearance.ts";

applyRememberedAppearance();
applyRememberedPageWidth();

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

// App declares the routes. The router is created here because only this kind can ask before leaving.
const router = createBrowserRouter([{ path: "*", element: <App /> }]);

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
