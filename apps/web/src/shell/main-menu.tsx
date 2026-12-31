import { type ComponentProps, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Button, Icon, LinkButton } from "../components/index.ts";
import { LeaveDialog } from "./leave-guard.tsx";
import type { ScreenName } from "./screen.tsx";

type Props = {
  /** Left out of the menu, which leads only to other screens. */
  screen: ScreenName;
  hasUnsavedChanges: boolean;
  onLogOut: () => void;
};

/** The browser closes a popover on Escape or an outside click, and returns the focus. */
export function MainMenu({ screen, hasUnsavedChanges, onLogOut }: Props) {
  const { t } = useTranslation();
  const [isAsking, setIsAsking] = useState(false);
  return (
    <>
      <MenuButton popoverTarget="main-menu" />
      <nav id="main-menu" popover="auto" aria-label={t("page.menu")} className="varanda-menu">
        {screen !== "editor" && (
          <Link to="/" state={{ isEditing: true }} viewTransition className="varanda-menu-item">
            <Icon name="edit" />
            {t("page.edit")}
          </Link>
        )}
        {screen !== "settings" && (
          <Link to="/settings" viewTransition className="varanda-menu-item">
            <Icon name="settings" />
            {t("settings.title")}
          </Link>
        )}
        <button
          type="button"
          className="varanda-menu-item"
          onClick={() => (hasUnsavedChanges ? setIsAsking(true) : onLogOut())}
        >
          <Icon name="logOut" />
          {t("page.logOut")}
        </button>
      </nav>
      {isAsking && (
        <LeaveDialog
          onStay={() => setIsAsking(false)}
          onLeave={() => {
            setIsAsking(false);
            onLogOut();
          }}
        />
      )}
    </>
  );
}

/** What a Visitor finds in place of the menu, which leads only to what they cannot do. */
export function LoginLink() {
  const { t } = useTranslation();
  return (
    <LinkButton to="/login" variant="quiet" className="varanda-login-link">
      {t("login.submit")}
    </LinkButton>
  );
}

/** By itself it does nothing, which is what the editor needs to show it. */
export function MenuButton(props: ComponentProps<"button">) {
  const { t } = useTranslation();
  return (
    <Button
      {...props}
      variant="quiet"
      shape="square"
      aria-label={t("page.menu")}
      className="varanda-menu-button"
    >
      <Icon name="menu" />
    </Button>
  );
}
