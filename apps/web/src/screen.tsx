import type { ReactNode } from "react";
import { Brand } from "./brand.tsx";

type Props = {
  /** What goes beside the name. On a phone, anything marked `order-last w-full` gets its own line. */
  top: ReactNode;
  children: ReactNode;
};

export function Screen({ top, children }: Props) {
  return (
    <div className="mx-auto flex max-w-[85rem] flex-col gap-9 px-4 pt-6 pb-12 sm:px-10">
      <header className="flex flex-wrap items-center justify-between gap-x-7 gap-y-4 sm:flex-nowrap">
        <Brand />
        {top}
      </header>
      <main className="flex flex-col gap-6">{children}</main>
    </div>
  );
}
