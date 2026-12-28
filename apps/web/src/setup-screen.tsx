import { minimumPasswordLength } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { useAccessChange } from "./access.ts";
import { setUp } from "./api.ts";
import { EntryPanel } from "./entry-panel.tsx";
import { ErrorMessage } from "./error-message.tsx";
import { Field } from "./field.tsx";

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
    <EntryPanel name="setup">
      <form
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          submit(new FormData(event.currentTarget));
        }}
      >
        <h2 className="font-semibold text-xl">{t("setup.title")}</h2>
        <Field id="setupCode" label={t("setup.code")} help={t("setup.codeHelp")}>
          <input
            id="setupCode"
            name="setupCode"
            aria-describedby="setupCode-help"
            autoComplete="off"
            required
          />
        </Field>
        <Field
          id="password"
          label={t("setup.password")}
          help={t("setup.passwordHelp", { minimumPasswordLength })}
        >
          <input
            id="password"
            name="password"
            type="password"
            aria-describedby="password-help"
            autoComplete="new-password"
            minLength={minimumPasswordLength}
            maxLength={128}
            required
          />
        </Field>
        <ErrorMessage error={setup.error} />
        <button type="submit" disabled={setup.isPending}>
          {t("setup.submit")}
        </button>
      </form>
    </EntryPanel>
  );
}
