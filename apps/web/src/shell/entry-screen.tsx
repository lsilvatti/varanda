import type { ReactNode } from "react";
import { Panel } from "../components/index.ts";
import { Brand } from "./brand.tsx";

type Props = {
  /** Tells the screens apart in custom CSS. */
  name: "loading" | "login" | "setup" | "unlock";
  children: ReactNode;
};

/** For what comes before the page: setup, login, and waiting for the first answer. */
export const EntryScreen = ({ name, children }: Props) => (
  <main
    data-screen={name}
    className="varanda-screen flex min-h-dvh items-center justify-center p-4"
  >
    {/* Waiting is usually over at once, and a panel that comes and goes would be a jump. */}
    <Panel
      className={`w-full max-w-md gap-6 p-6 sm:p-8 ${name === "loading" ? "varanda-loading" : ""}`}
    >
      <Brand />
      {children}
    </Panel>
  </main>
);
