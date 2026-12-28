import { minimumPasswordLength } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { useAccessChange } from "./access.ts";
import { setUp } from "./api.ts";
import { ErrorMessage } from "./error-message.tsx";

export function SetupScreen() {
  const { t } = useTranslation();
  const setup = useAccessChange(setUp);

  function submit(form: FormData) {
    setup.mutate({
      setupCode: String(form.get("setupCode")),
      password: String(form.get("password")),
    });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit(new FormData(event.currentTarget));
      }}
    >
      <h2>{t("setup.title")}</h2>
      <p>
        <label htmlFor="setupCode">{t("setup.code")}</label>{" "}
        <input
          id="setupCode"
          name="setupCode"
          aria-describedby="setupCodeHelp"
          autoComplete="off"
          required
        />
        <br />
        <small id="setupCodeHelp">{t("setup.codeHelp")}</small>
      </p>
      <p>
        <label htmlFor="password">{t("setup.password")}</label>{" "}
        <input
          id="password"
          name="password"
          type="password"
          aria-describedby="passwordHelp"
          autoComplete="new-password"
          minLength={minimumPasswordLength}
          maxLength={128}
          required
        />
        <br />
        <small id="passwordHelp">{t("setup.passwordHelp", { minimumPasswordLength })}</small>
      </p>
      <ErrorMessage error={setup.error} />
      <button type="submit" disabled={setup.isPending}>
        {t("setup.submit")}
      </button>
    </form>
  );
}
