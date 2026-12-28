import type { Group, NewGroupRequest, Page } from "@varanda/contract";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button, InputField, Title } from "../components/index.ts";
import { ErrorMessage } from "../shell/index.ts";
import { usePageChange } from "./use-page.ts";

type Props = {
  title: string;
  submitLabel: string;
  /** Leave out to add a new Group. */
  group?: Group;
  /** For when the name is the only thing left to fill in. */
  isFocused?: boolean;
  request: (values: NewGroupRequest) => Promise<Page>;
};

export function GroupForm({ title, submitLabel, group, isFocused = false, request }: Props) {
  const { t } = useTranslation();
  const change = usePageChange(request);
  const nameInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (isFocused) nameInput.current?.focus();
  }, [isFocused]);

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
        <Title as="legend" className="mb-3">
          {title}
        </Title>
        <div className="flex max-w-xl flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1">
            <InputField
              label={t("group.name")}
              ref={nameInput}
              name="name"
              defaultValue={group?.name}
              maxLength={100}
              required
            />
          </div>
          <Button type="submit" variant="primary" disabled={change.isPending}>
            {submitLabel}
          </Button>
        </div>
        <ErrorMessage error={change.error} />
      </fieldset>
    </form>
  );
}
