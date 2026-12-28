import type { Access } from "@varanda/contract";
import { Navigate, Route, Routes } from "react-router";
import { useAccess } from "./access.ts";
import { LoginScreen } from "./login-screen.tsx";
import { PageScreen } from "./page/page-screen.tsx";
import { QueryStatus } from "./query-status.tsx";
import { SetupScreen } from "./setup-screen.tsx";

export function App() {
  const access = useAccess();
  return (
    <main>
      <h1>Varanda</h1>
      {access.data ? <Screens state={access.data.state} /> : <QueryStatus query={access} />}
    </main>
  );
}

function Screens({ state }: { state: Access["state"] }) {
  if (state === "needs-setup") return <SetupScreen />;

  const isLoggedIn = state === "administrator";
  return (
    <Routes>
      <Route path="/" element={isLoggedIn ? <PageScreen /> : <Navigate to="/login" replace />} />
      <Route path="/login" element={isLoggedIn ? <Navigate to="/" replace /> : <LoginScreen />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
