import type { Group, Page, Service, ServiceRequest } from "@varanda/contract";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { ErrorMessage } from "../error-message.tsx";
import { usePageChange } from "./use-page.ts";

type Props = {
  title: string;
  submitLabel: string;
  groups: Group[];
  groupId: string;
  /** Leave out to add a new Service. */
  service?: Service;
  request: (values: ServiceRequest) => Promise<Page>;
};

export function ServiceForm({ title, submitLabel, groups, groupId, service, request }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const change = usePageChange(request);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const fields = new FormData(form);
        const values = {
          name: String(fields.get("name")),
          url: String(fields.get("url")),
          groupId: service ? String(fields.get("groupId")) : groupId,
        };
        change.mutate(values, { onSuccess: () => service || form.reset() });
      }}
    >
      <fieldset>
        <legend>{title}</legend>
        <label htmlFor={`${id}-name`}>{t("service.name")}</label>{" "}
        <input
          id={`${id}-name`}
          name="name"
          defaultValue={service?.name}
          maxLength={100}
          required
        />{" "}
        <label htmlFor={`${id}-url`}>{t("service.link")}</label>{" "}
        <input
          id={`${id}-url`}
          name="url"
          type="url"
          placeholder="http://"
          defaultValue={service?.url}
          maxLength={2048}
          required
        />{" "}
        {service && (
          <>
            <label htmlFor={`${id}-group`}>{t("service.group")}</label>{" "}
            <select id={`${id}-group`} name="groupId" defaultValue={groupId}>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>{" "}
          </>
        )}
        <button type="submit" disabled={change.isPending}>
          {submitLabel}
        </button>
        <ErrorMessage error={change.error} />
      </fieldset>
    </form>
  );
}
