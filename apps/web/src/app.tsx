import type { Access } from "@varanda/contract";
import { Navigate, Route, Routes, useLocation } from "react-router";
import { useAccess } from "./access.ts";
import { NewDocument, needsNewDocument } from "./custom-code/custom-javascript.tsx";
import { useIsUnlocked } from "./editing.ts";
import { LoginScreen, SetupScreen } from "./entry/index.ts";
import { PageScreen } from "./page/page-screen.tsx";
import { useAppliedPageWidth } from "./page/page-width.ts";
import { SettingsScreen } from "./settings/settings-screen.tsx";
import { settingsRoute } from "./settings-address.ts";
import { EntryScreen, QueryStatus, UnlockDialog, UnlockScreen } from "./shell/index.ts";
import { useAppliedAppearance } from "./theme/use-appearance.ts";

export function App() {
  useAppliedAppearance();
  const access = useAccess();
  const state = access.data?.state;
  useAppliedPageWidth(state === "administrator");
  if (access.data) return <Screens state={access.data.state} />;
  return (
    <EntryScreen name="loading">
      <QueryStatus query={access} />
    </EntryScreen>
  );
}

function Screens({ state }: { state: Access["state"] }) {
  const { pathname } = useLocation();
  const isUnlocked = useIsUnlocked();
  const isPage = state === "administrator" && pathname === "/";
  if (!isPage && needsNewDocument()) return <NewDocument />;

  if (state === "needs-setup") return <SetupScreen />;

  if (state !== "administrator") {
    return (
      <Routes>
        <Route path="/login" element={<LoginScreen />} />
        {/* Stays at this address, where custom CSS does not apply and so cannot hide the form. */}
        <Route path={settingsRoute} element={<LoginScreen />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }
  return (
    <>
      <Routes>
        <Route path="/" element={<PageScreen />} />
        <Route path={settingsRoute} element={isUnlocked ? <SettingsScreen /> : <UnlockScreen />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <UnlockDialog />
    </>
  );
}
