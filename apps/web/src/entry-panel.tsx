import type { ReactNode } from "react";
import { Brand } from "./brand.tsx";

type Props = {
  /** Tells the screens apart in custom CSS. */
  name: "loading" | "login" | "setup";
  children: ReactNode;
};

/** For what comes before the page: setup, login, and waiting for the first answer. */
export function EntryPanel({ name, children }: Props) {
  return (
    <main
      data-screen={name}
      className="varanda-screen flex min-h-dvh items-center justify-center p-4"
    >
      <div className="varanda-panel flex w-full max-w-md flex-col gap-6 rounded-3xl bg-panel p-6 sm:p-8">
        <Brand />
        {children}
      </div>
    </main>
  );
}
