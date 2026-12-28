import type { ReactNode } from "react";
import { Brand } from "./brand.tsx";

type Props = {
  /** Tells the screens apart in custom CSS. */
  name: "page" | "editor" | "settings";
  /** What goes beside the name. On a phone, anything marked `order-last w-full` gets its own line. */
  top: ReactNode;
  /** Keeps the top in sight. Only the content scrolls, so the top never covers any of it. */
  isTopFixed?: boolean;
  children: ReactNode;
};

const widthStyle = "mx-auto w-full max-w-[85rem] px-4 sm:px-10";

export function Screen({ name, top, isTopFixed = false, children }: Props) {
  const header = (
    <header
      className={`varanda-header flex flex-wrap items-center justify-between gap-x-7 gap-y-4 pt-6 sm:flex-nowrap ${widthStyle}`}
    >
      {/* On a panel, so that the name can be read on any wallpaper. */}
      <div className="min-w-0 max-w-[calc(100%-5rem)] flex-none rounded-2xl bg-panel py-1.5 pr-4 pl-1.5 sm:max-w-80">
        <Brand />
      </div>
      {top}
    </header>
  );
  const content = (
    <main className={`varanda-content flex flex-col gap-6 pb-12 ${widthStyle}`}>{children}</main>
  );

  if (!isTopFixed) {
    return (
      <div data-screen={name} className="varanda-screen flex flex-col gap-9">
        {header}
        {content}
      </div>
    );
  }
  return (
    <div data-screen={name} className="varanda-screen flex h-dvh flex-col gap-3">
      {header}
      {/* Fades out below the top. Relative, or text hidden with sr-only makes the page scroll too. */}
      <div className="relative min-h-0 flex-1 overflow-y-auto pt-6 [mask-image:linear-gradient(transparent,black_1.5rem)]">
        {content}
      </div>
    </div>
  );
}
