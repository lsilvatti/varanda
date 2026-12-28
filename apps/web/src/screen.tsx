import type { ReactNode } from "react";
import { Brand } from "./brand.tsx";

type Props = {
  /** Tells the screens apart in custom CSS. */
  name: "page" | "editor" | "settings";
  /** What goes beside the name. On a phone, anything marked `order-last w-full` gets its own line. */
  top: ReactNode;
  children: ReactNode;
};

export function Screen({ name, top, children }: Props) {
  return (
    <div
      data-screen={name}
      className="varanda-screen mx-auto flex max-w-[85rem] flex-col gap-9 px-4 pt-6 pb-12 sm:px-10"
    >
      <header className="varanda-header flex flex-wrap items-center justify-between gap-x-7 gap-y-4 sm:flex-nowrap">
        {/* On a panel, so that the name can be read on any wallpaper. */}
        <div className="min-w-0 max-w-[calc(100%-5rem)] flex-none rounded-2xl bg-panel py-1.5 pr-4 pl-1.5 sm:max-w-80">
          <Brand />
        </div>
        {top}
      </header>
      <main className="varanda-content flex flex-col gap-6">{children}</main>
    </div>
  );
}
