import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { unlockEditing } from "../api.ts";
import { Actions, Button, Dialog, HelpText, InputField, LinkButton } from "../components/index.ts";
import { keepEditingToken, stopAsking, useUnlockQuestion } from "../editing.ts";
import { EntryScreen } from "./entry-screen.tsx";
import { ErrorMessage } from "./error-message.tsx";

function useUnlock(onUnlocked?: () => void) {
  return useMutation({
    mutationFn: unlockEditing,
    onSuccess: ({ token }) => {
      keepEditingToken(token);
      onUnlocked?.();
    },
  });
}

const passwordIn = (form: HTMLFormElement) => ({
  password: String(new FormData(form).get("password")),
});

function PasswordField({ error }: { error: Error | null }) {
  const { t } = useTranslation();
  return (
    <>
      <HelpText>{t("editing.help")}</HelpText>
      <InputField
        label={t("editing.password")}
        name="password"
        type="password"
        autoComplete="current-password"
        // The only thing to do here.
        autoFocus
        required
      />
      <ErrorMessage error={error} />
    </>
  );
}

/** Asks for the Editing Password over any screen, whenever `askToUnlock` is called. */
export function UnlockDialog() {
  const question = useUnlockQuestion();
  return question && <OpenUnlockDialog onUnlocked={question.onUnlocked} />;
}

function OpenUnlockDialog({ onUnlocked }: { onUnlocked?: () => void }) {
  const { t } = useTranslation();
  const unlock = useUnlock(() => {
    stopAsking();
    onUnlocked?.();
  });
  return (
    <Dialog title={t("editing.unlockTitle")} onClose={stopAsking}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          unlock.mutate(passwordIn(event.currentTarget));
        }}
      >
        <PasswordField error={unlock.error} />
        <Actions>
          <Button onClick={stopAsking}>{t("actions.cancel")}</Button>
          <Button type="submit" variant="primary" disabled={unlock.isPending}>
            {t("editing.unlock")}
          </Button>
        </Actions>
      </form>
    </Dialog>
  );
}

/**
 * In place of a screen that cannot be seen while editing is locked. At the address of the Settings,
 * where custom CSS does not apply, it is the way in when that CSS hides the button of the Page.
 */
export function UnlockScreen() {
  const { t } = useTranslation();
  const unlock = useUnlock();
  return (
    <EntryScreen name="unlock">
      <form
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          unlock.mutate(passwordIn(event.currentTarget));
        }}
      >
        <PasswordField error={unlock.error} />
        <Button type="submit" variant="primary" disabled={unlock.isPending}>
          {t("editing.unlock")}
        </Button>
        <LinkButton to="/" variant="quiet">
          {t("page.back")}
        </LinkButton>
      </form>
    </EntryScreen>
  );
}
