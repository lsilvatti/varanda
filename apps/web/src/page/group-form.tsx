import type { Group, GroupRequest, Page } from "@varanda/contract";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { ErrorMessage } from "../error-message.tsx";
import { usePageChange } from "./use-page.ts";

type Props = {
  title: string;
  submitLabel: string;
  /** Leave out to add a new Group. */
  group?: Group;
  request: (values: GroupRequest) => Promise<Page>;
};

export function GroupForm({ title, submitLabel, group, request }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const change = usePageChange(request);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const values = { name: String(new FormData(form).get("name")) };
        change.mutate(values, { onSuccess: () => group || form.reset() });
      }}
    >
      <fieldset>
        <legend>{title}</legend>
        <label htmlFor={id}>{t("group.name")}</label>{" "}
        <input id={id} name="name" defaultValue={group?.name} maxLength={100} required />{" "}
        <button type="submit" disabled={change.isPending}>
          {submitLabel}
        </button>
        <ErrorMessage error={change.error} />
      </fieldset>
    </form>
  );
}
