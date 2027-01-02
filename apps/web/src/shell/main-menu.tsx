import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Button, Icon } from "../components/index.ts";
import { askToUnlock, useIsUnlocked } from "../editing.ts";
import { useSettings } from "../settings/use-settings.ts";
import { LeaveDialog } from "./leave-guard.tsx";
import type { ScreenName } from "./screen.tsx";

type Props = {
  /** Left out of the menu, which leads only to other screens. */
  screen: ScreenName;
  hasUnsavedChanges: boolean;
  onLock: () => void;
};

/**
 * In the corner of the window, beside everything else. While editing is locked it asks for the
 * password, and then it opens the menu. The browser closes a popover on Escape or an outside click,
 * and returns the focus.
 */
export function MainMenu({ screen, hasUnsavedChanges, onLock }: Props) {
  const { t } = useTranslation();
  const isUnlocked = useIsUnlocked();
  const settings = useSettings();
  const [isAsking, setIsAsking] = useState(false);
  const [opensNext, setOpensNext] = useState(false);
  const menu = useRef<HTMLElement>(null);

  // Only once the window that asked is gone, or it would cover the menu.
  useEffect(() => {
    if (!opensNext || !isUnlocked) return;
    setOpensNext(false);
    menu.current?.showPopover?.();
  }, [opensNext, isUnlocked]);

  // Out of sight until the Settings arrive, because appearing is better than vanishing.
  const isHidden = !isUnlocked && (settings.isPending || settings.data?.hidesEditingButton);
  return (
    <>
      <div className="varanda-menu-place">
        <div aria-hidden="true" className="varanda-menu-backdrop" />
        <Button
          variant="quiet"
          shape="square"
          aria-label={t(isUnlocked ? "page.menu" : "editing.unlockTitle")}
          className="varanda-menu-button"
          data-locked={!isUnlocked || undefined}
          data-hidden={isHidden || undefined}
          popoverTarget={isUnlocked ? "main-menu" : undefined}
          onClick={isUnlocked ? undefined : () => askToUnlock(() => setOpensNext(true))}
        >
          <Icon name="settings" />
        </Button>
        {isUnlocked && (
          <nav
            ref={menu}
            id="main-menu"
            popover="auto"
            aria-label={t("page.menu")}
            className="varanda-menu"
          >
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
              onClick={() => (hasUnsavedChanges ? setIsAsking(true) : onLock())}
            >
              <Icon name="logOut" />
              {t("page.logOut")}
            </button>
          </nav>
        )}
      </div>
      {isAsking && (
        <LeaveDialog
          onStay={() => setIsAsking(false)}
          onLeave={() => {
            setIsAsking(false);
            onLock();
          }}
        />
      )}
    </>
  );
}
