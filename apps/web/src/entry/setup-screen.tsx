import { minimumPasswordLength } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { useAccessChange } from "../access.ts";
import { setUp } from "../api.ts";
import { Button, InputField, Title } from "../components/index.ts";
import { EntryScreen, ErrorMessage } from "../shell/index.ts";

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
    <EntryScreen name="setup">
      <form
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          submit(new FormData(event.currentTarget));
        }}
      >
        <Title as="h2">{t("setup.title")}</Title>
        <InputField
          label={t("setup.code")}
          help={t("setup.codeHelp")}
          name="setupCode"
          autoComplete="off"
          required
        />
        <InputField
          label={t("setup.password")}
          help={t("setup.passwordHelp", { minimumPasswordLength })}
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={minimumPasswordLength}
          maxLength={128}
          required
        />
        <ErrorMessage error={setup.error} />
        <Button type="submit" variant="primary" disabled={setup.isPending}>
          {t("setup.submit")}
        </Button>
      </form>
    </EntryScreen>
  );
}
