import { useCallback, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useBeforeUnload, useBlocker } from "react-router";
import { ConfirmDialog } from "../components/index.ts";

type Props = {
  isChanged: boolean;
  /** Tells the addresses of the same screen, where nothing is lost. */
  staysAt?: (path: string) => boolean;
};

/** The one on top, when there are several. */
const openWindow = () => [...document.querySelectorAll<HTMLDialogElement>("dialog[open]")].at(-1);

/** Asks before leaving a screen with changes that were not saved. */
export function LeaveGuard({ isChanged, staysAt }: Props) {
  const blocker = useBlocker(({ nextLocation, historyAction }) => {
    if (staysAt?.(nextLocation.pathname)) return historyAction === "POP" && Boolean(openWindow());
    // Locking editing has already asked.
    return isChanged && !nextLocation.state?.hasLoggedOut;
  });

  // Going back within the screen closes a window first. Otherwise the window could vanish with
  // the part it is in, and still keep the rest of the screen from being used.
  const isWindowInTheWay =
    blocker.state === "blocked" && Boolean(staysAt?.(blocker.location.pathname));
  useEffect(() => {
    if (!isWindowInTheWay) return;
    blocker.reset?.();
    // As Escape does, so that a window with something typed can still ask.
    openWindow()?.requestClose?.();
  }, [isWindowInTheWay, blocker]);

  // Closing or reloading the tab. Browsers show their own words here and accept no others.
  useBeforeUnload(useCallback((event) => isChanged && event.preventDefault(), [isChanged]));

  if (blocker.state !== "blocked" || isWindowInTheWay) return null;
  return <LeaveDialog onStay={() => blocker.reset()} onLeave={() => blocker.proceed()} />;
}

export function LeaveDialog({ onStay, onLeave }: { onStay: () => void; onLeave: () => void }) {
  const { t } = useTranslation();
  return (
    <ConfirmDialog
      title={t("leave.title")}
      confirmLabel={t("leave.confirm")}
      cancelLabel={t("leave.stay")}
      onCancel={onStay}
      onConfirm={onLeave}
    />
  );
}
