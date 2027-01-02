import { useTranslation } from "react-i18next";
import { useAccessChange } from "../access.ts";
import { logIn } from "../api.ts";
import { Button, InputField } from "../components/index.ts";
import { EntryScreen, ErrorMessage } from "../shell/index.ts";

export function LoginScreen() {
  const { t } = useTranslation();
  const login = useAccessChange(logIn);

  return (
    <EntryScreen name="login">
      <form
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          login.mutate({ password: String(form.get("password")) });
        }}
      >
        <InputField
          label={t("login.password")}
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
        <ErrorMessage error={login.error} />
        <Button type="submit" variant="primary" disabled={login.isPending}>
          {t("login.submit")}
        </Button>
      </form>
    </EntryScreen>
  );
}
