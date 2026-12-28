import { useTranslation } from "react-i18next";
import { useAccessChange } from "./access.ts";
import { logIn } from "./api.ts";
import { EntryPanel } from "./entry-panel.tsx";
import { ErrorMessage } from "./error-message.tsx";
import { Field } from "./field.tsx";

export function LoginScreen() {
  const { t } = useTranslation();
  const login = useAccessChange(logIn);

  return (
    <EntryPanel name="login">
      <form
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          login.mutate({ password: String(form.get("password")) });
        }}
      >
        <Field id="password" label={t("login.password")}>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </Field>
        <ErrorMessage error={login.error} />
        <button type="submit" disabled={login.isPending}>
          {t("login.submit")}
        </button>
      </form>
    </EntryPanel>
  );
}
