import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { minimumPasswordLength } from "@varanda/contract";
import { useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useAccessChange, useCanLogOut } from "../access.ts";
import { changeEditingPassword, fetchEditingState, logOut } from "../api.ts";
import {
  Actions,
  Button,
  CheckboxField,
  Dialog,
  HelpText,
  Icon,
  InputField,
} from "../components/index.ts";
import { keepEditingToken } from "../editing.ts";
import { ErrorMessage } from "../shell/index.ts";

const queryKey = ["editing"];

type FieldsProps = {
  hidesButton: boolean;
  onHidesButtonChange: (hidesButton: boolean) => void;
  hasUnsavedChanges: boolean;
};

export function EditingFields({
  hidesButton,
  onHidesButtonChange,
  hasUnsavedChanges,
}: FieldsProps) {
  const { t } = useTranslation();
  const canLogOut = useCanLogOut();
  const logout = useAccessChange(logOut);
  return (
    <>
      <div className="varanda-settings-group">
        <p className="varanda-settings-heading">{t("editing.heading")}</p>
        <EditingPassword />
        <div>
          <CheckboxField
            label={t("editing.hidesButton")}
            checked={hidesButton}
            onChange={(event) => onHidesButtonChange(event.target.checked)}
          />
          <HelpText>{t("editing.hidesButtonHelp")}</HelpText>
        </div>
      </div>
      {canLogOut && (
        <div className="varanda-settings-group">
          <p className="varanda-settings-heading">{t("editing.loginHeading")}</p>
          <div className="flex flex-col items-start gap-2">
            <Button
              disabled={hasUnsavedChanges || logout.isPending}
              onClick={() => logout.mutate()}
            >
              <Icon name="logOut" />
              {t("editing.endLogin")}
            </Button>
            <HelpText>
              {t(hasUnsavedChanges ? "editing.endLoginUnsaved" : "editing.endLoginHelp")}
            </HelpText>
            <ErrorMessage error={logout.error} />
          </div>
        </div>
      )}
    </>
  );
}

/** Changes at once, apart from Save, because it asks for the current password. */
function EditingPassword() {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [hasChanged, setHasChanged] = useState(false);
  const state = useQuery({ queryKey, queryFn: fetchEditingState }).data;
  return (
    <div className="flex flex-col items-start gap-2">
      {state && (
        <HelpText>{t(state.hasOwnPassword ? "editing.isOwn" : "editing.isOfLogin")}</HelpText>
      )}
      <Button
        disabled={!state}
        onClick={() => {
          setHasChanged(false);
          setIsOpen(true);
        }}
      >
        {t("editing.change")}
      </Button>
      {hasChanged && (
        <p role="status" className="varanda-help">
          {t("editing.changed")}
        </p>
      )}
      {isOpen && state && (
        <ChangeDialog
          hasOwnPassword={state.hasOwnPassword}
          onClose={() => setIsOpen(false)}
          onChanged={() => {
            setIsOpen(false);
            setHasChanged(true);
          }}
        />
      )}
    </div>
  );
}

type Props = { hasOwnPassword: boolean; onClose: () => void; onChanged: () => void };

function ChangeDialog({ hasOwnPassword, onClose, onChanged }: Props) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [usesLogin, setUsesLogin] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [repeated, setRepeated] = useState("");
  const change = useMutation({
    mutationFn: changeEditingPassword,
    onSuccess: ({ token }) => {
      keepEditingToken(token);
      queryClient.invalidateQueries({ queryKey });
      onChanged();
    },
  });
  // Outside the form of the Settings, because a form cannot hold another.
  return createPortal(
    <Dialog title={t("editing.change")} onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          // React would still tell the form of the Settings, which would save.
          event.stopPropagation();
          const currentPassword = String(new FormData(event.currentTarget).get("currentPassword"));
          change.mutate({ currentPassword, newPassword: usesLogin ? null : newPassword });
        }}
      >
        <InputField
          label={t("editing.current")}
          help={hasOwnPassword ? undefined : t("editing.currentHelp")}
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          maxLength={128}
          required
        />
        {hasOwnPassword && (
          <CheckboxField
            label={t("editing.useLogin")}
            checked={usesLogin}
            onChange={(event) => setUsesLogin(event.target.checked)}
          />
        )}
        {!usesLogin && (
          <>
            <InputField
              label={t("editing.new")}
              help={t("setup.passwordHelp", { minimumPasswordLength })}
              type="password"
              autoComplete="new-password"
              minLength={minimumPasswordLength}
              maxLength={128}
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              required
            />
            <InputField
              label={t("editing.repeat")}
              type="password"
              autoComplete="new-password"
              value={repeated}
              onChange={(event) => setRepeated(event.target.value)}
              error={repeated && repeated !== newPassword ? t("editing.different") : undefined}
              required
            />
          </>
        )}
        <HelpText>{t("editing.changeHelp")}</HelpText>
        <ErrorMessage error={change.error} />
        <Actions>
          <Button onClick={onClose}>{t("actions.cancel")}</Button>
          <Button type="submit" variant="primary" disabled={change.isPending}>
            {t("editing.change")}
          </Button>
        </Actions>
      </form>
    </Dialog>,
    document.body,
  );
}
