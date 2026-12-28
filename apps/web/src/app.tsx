import type { Access } from "@varanda/contract";
import type { ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { useAccess } from "./access.ts";
import { ErrorMessage } from "./error-message.tsx";
import { HomeScreen } from "./home-screen.tsx";
import { LoginScreen } from "./login-screen.tsx";
import { SetupScreen } from "./setup-screen.tsx";

const screens: Record<Access["state"], ComponentType> = {
  "needs-setup": SetupScreen,
  "logged-out": LoginScreen,
  administrator: HomeScreen,
};

export function App() {
  return (
    <main>
      <h1>Varanda</h1>
      <CurrentScreen />
    </main>
  );
}

function CurrentScreen() {
  const { t } = useTranslation();
  const access = useAccess();

  if (access.data) {
    const Screen = screens[access.data.state];
    return <Screen />;
  }
  if (access.isPending) return <p>{t("app.loading")}</p>;
  return (
    <>
      <ErrorMessage error={access.error} />
      <button type="button" onClick={() => access.refetch()}>
        {t("app.retry")}
      </button>
    </>
  );
}
