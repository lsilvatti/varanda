import type { Access } from "@varanda/contract";
import { Navigate, Route, Routes } from "react-router";
import { useAccess } from "./access.ts";
import { EntryPanel } from "./entry-panel.tsx";
import { LoginScreen } from "./login-screen.tsx";
import { PageScreen } from "./page/page-screen.tsx";
import { QueryStatus } from "./query-status.tsx";
import { SettingsScreen } from "./settings/settings-screen.tsx";
import { SetupScreen } from "./setup-screen.tsx";
import { useAppliedAppearance } from "./theme/use-appearance.ts";

export function App() {
  useAppliedAppearance();
  const access = useAccess();
  if (access.data) return <Screens state={access.data.state} />;
  return (
    <EntryPanel name="loading">
      <QueryStatus query={access} />
    </EntryPanel>
  );
}

function Screens({ state }: { state: Access["state"] }) {
  if (state === "needs-setup") return <SetupScreen />;

  if (state === "logged-out") {
    return (
      <Routes>
        <Route path="/login" element={<LoginScreen />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }
  return (
    <Routes>
      <Route path="/" element={<PageScreen />} />
      <Route path="/settings" element={<SettingsScreen />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
