import { useTranslation } from "react-i18next";
import { useAccessChange } from "./access.ts";
import { logIn } from "./api.ts";
import { ErrorMessage } from "./error-message.tsx";

export function LoginScreen() {
  const { t } = useTranslation();
  const login = useAccessChange(logIn);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        login.mutate({ password: String(form.get("password")) });
      }}
    >
      <p>
        <label htmlFor="password">{t("login.password")}</label>{" "}
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </p>
      <ErrorMessage error={login.error} />
      <button type="submit" disabled={login.isPending}>
        {t("login.submit")}
      </button>
    </form>
  );
}
