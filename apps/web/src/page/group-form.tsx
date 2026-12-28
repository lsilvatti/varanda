import type { Group, GroupRequest, Page } from "@varanda/contract";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { ErrorMessage } from "../error-message.tsx";
import { Field } from "../field.tsx";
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
        <legend className="mb-3 font-semibold text-xl">{title}</legend>
        <div className="flex max-w-xl flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1">
            <Field id={id} label={t("group.name")}>
              <input id={id} name="name" defaultValue={group?.name} maxLength={100} required />
            </Field>
          </div>
          <button type="submit" disabled={change.isPending}>
            {submitLabel}
          </button>
        </div>
        <ErrorMessage error={change.error} />
      </fieldset>
    </form>
  );
}
