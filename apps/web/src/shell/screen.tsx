import type { HeaderPartKind } from "@varanda/contract";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useAccessChange, useIsVisitor } from "../access.ts";
import { logOut } from "../api.ts";
import { Panel } from "../components/index.ts";
import { useIdentity } from "../theme/use-appearance.ts";
import { Brand } from "./brand.tsx";
import { ErrorMessage, type UnsavedSections } from "./error-message.tsx";
import { HeaderFrame } from "./header-frame.tsx";
import { LoginLink, MainMenu } from "./main-menu.tsx";
import { useHeader } from "./use-header.ts";

export type ScreenName = "page" | "editor" | "settings";

const contentId = "content";

type Props = {
  /** Tells the screens apart in custom CSS. */
  name: ScreenName;
  /**
   * What stands at the top besides the name and the menu. A `Bar` always goes between them, for the
   * screens whose actions must stay in one place. Parts go where the Administrator put them.
   */
  top: { bar: ReactNode } | { parts: Partial<Record<HeaderPartKind, ReactNode>> };
  /** Shown below the top, and in sight as long as it is. */
  belowTop?: ReactNode;
  /** For an action that started at the top. */
  error?: Error | null;
  /** What the error left unsaved, when the action saves several sections. */
  unsaved?: UnsavedSections;
  /** Asks before logging out, which would lose them. */
  hasUnsavedChanges?: boolean;
  children: ReactNode;
};

/** The same frame around the Page and every screen after login, so that nothing jumps from one to the next. */
export function Screen(props: Props) {
  const { name, top, belowTop, error = null, unsaved, hasUnsavedChanges = false, children } = props;
  const isVisitor = useIsVisitor();
  const logout = useAccessChange(logOut);
  const navigate = useNavigate();
  const shownError = error ?? logout.error;
  const header = useHeader();
  const { name: installationName } = useIdentity();

  async function leave() {
    await logout.mutateAsync();
    // Where a Visitor may stay, on an Open Network.
    navigate("/", { state: { hasLoggedOut: true } });
  }

  const brand = <Brand />;
  const menu = isVisitor ? (
    <LoginLink />
  ) : (
    <MainMenu
      screen={name}
      hasUnsavedChanges={hasUnsavedChanges}
      // The error is shown below.
      onLogOut={() => leave().catch(() => {})}
    />
  );
  const parts =
    "bar" in top
      ? [
          { kind: "brand", content: brand },
          { kind: "title", content: top.bar },
          { kind: "menu", content: menu },
        ]
      : header.parts
          .filter(({ isShown }) => isShown)
          .map(({ kind }) => ({ kind, content: { brand, menu, ...top.parts }[kind] }))
          .filter(({ content }) => content);

  return (
    <div data-screen={name} className="varanda-screen">
      <SkipLink />
      <header
        className="varanda-header"
        data-stays-at-top={"bar" in top || header.staysAtTop || undefined}
      >
        <div aria-hidden="true" className="varanda-header-backdrop" />
        {!parts.some(({ kind }) => kind === "brand") && (
          <h1 className="sr-only">{installationName}</h1>
        )}
        <HeaderFrame header={header} parts={parts}>
          {shownError && (
            <Panel className="mt-3">
              <ErrorMessage error={shownError} unsaved={error ? unsaved : undefined} />
            </Panel>
          )}
        </HeaderFrame>
        {belowTop}
      </header>
      <main id={contentId} tabIndex={-1} className="varanda-content">
        {children}
      </main>
    </div>
  );
}

/** Lets the keyboard pass the top. In sight only while it has the focus. */
function SkipLink() {
  const { t } = useTranslation();
  return (
    <a
      href={`#${contentId}`}
      className="varanda-skip-link"
      // Following the link would add to the history, which the router reads.
      onClick={(event) => {
        event.preventDefault();
        document.getElementById(contentId)?.focus();
      }}
    >
      {t("page.skipToContent")}
    </a>
  );
}
