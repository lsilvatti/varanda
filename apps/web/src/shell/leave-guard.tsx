import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useBeforeUnload, useBlocker } from "react-router";
import { ConfirmDialog } from "../components/index.ts";

type Props = {
  isChanged: boolean;
  /** Tells the addresses of the same screen, where nothing is lost. */
  staysAt?: (path: string) => boolean;
};

/** Asks before leaving a screen with changes that were not saved. */
export function LeaveGuard({ isChanged, staysAt }: Props) {
  const blocker = useBlocker(
    ({ nextLocation }) =>
      isChanged &&
      // Logging out has already asked.
      !nextLocation.state?.hasLoggedOut &&
      !staysAt?.(nextLocation.pathname),
  );

  // Closing or reloading the tab. Browsers show their own words here and accept no others.
  useBeforeUnload(useCallback((event) => isChanged && event.preventDefault(), [isChanged]));

  if (blocker.state !== "blocked") return null;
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
