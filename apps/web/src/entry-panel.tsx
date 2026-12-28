import type { ReactNode } from "react";
import { Brand } from "./brand.tsx";

/** For what comes before the page: setup, login, and waiting for the first answer. */
export function EntryPanel({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="flex w-full max-w-md flex-col gap-6 rounded-3xl bg-panel p-6 sm:p-8">
        <Brand />
        {children}
      </div>
    </main>
  );
}
