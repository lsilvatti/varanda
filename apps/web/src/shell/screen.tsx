import type { ReactNode } from "react";
import { useAccessChange } from "../access.ts";
import { logOut } from "../api.ts";
import { Panel } from "../components/index.ts";
import { Brand } from "./brand.tsx";
import { ErrorMessage } from "./error-message.tsx";
import { MainMenu } from "./main-menu.tsx";

export type ScreenName = "page" | "editor" | "settings";

type Props = {
  /** Tells the screens apart in custom CSS. */
  name: ScreenName;
  /** What stands between the name and the menu: a `Bar`, so that every top is equally tall. */
  bar: ReactNode;
  /** Shown below the bar, for an action that started there. */
  error?: Error | null;
  /** Asks before logging out, which would lose them. */
  hasUnsavedChanges?: boolean;
  children: ReactNode;
};

/**
 * The same frame around every screen after login, so that nothing jumps from one to the next. The
 * top stays in sight while the content scrolls out of view behind it.
 */
export function Screen({ name, bar, error = null, hasUnsavedChanges = false, children }: Props) {
  const logout = useAccessChange(logOut);
  const shownError = error ?? logout.error;
  return (
    <div data-screen={name} className="varanda-screen">
      <header className="varanda-header">
        <div aria-hidden="true" className="varanda-header-backdrop" />
        <div className="varanda-header-row">
          <Brand />
          <div className="varanda-header-bar">{bar}</div>
          <MainMenu
            screen={name}
            hasUnsavedChanges={hasUnsavedChanges}
            onLogOut={() => logout.mutate()}
          />
        </div>
        {shownError && (
          <Panel className="mt-3">
            <ErrorMessage error={shownError} />
          </Panel>
        )}
      </header>
      <main className="varanda-content">{children}</main>
    </div>
  );
}
