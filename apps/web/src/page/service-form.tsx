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
          isChecked: fields.has("isChecked"),
          checkAddress: String(fields.get("checkAddress")).trim() || null,
          acceptsInvalidCertificate: fields.has("acceptsInvalidCertificate"),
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
        <br />
        <input
          id={`${id}-checked`}
          name="isChecked"
          type="checkbox"
          defaultChecked={service?.isChecked ?? true}
        />{" "}
        <label htmlFor={`${id}-checked`}>{t("service.isChecked")}</label>
        <br />
        <label htmlFor={`${id}-address`}>{t("service.checkAddress")}</label>{" "}
        <input
          id={`${id}-address`}
          name="checkAddress"
          type="url"
          placeholder="http://"
          aria-describedby={`${id}-address-help`}
          defaultValue={service?.checkAddress ?? ""}
          maxLength={2048}
        />{" "}
        <small id={`${id}-address-help`}>{t("service.checkAddressHelp")}</small>
        <br />
        <input
          id={`${id}-certificate`}
          name="acceptsInvalidCertificate"
          type="checkbox"
          defaultChecked={service?.acceptsInvalidCertificate}
        />{" "}
        <label htmlFor={`${id}-certificate`}>{t("service.acceptsInvalidCertificate")}</label>
        <br />
        <button type="submit" disabled={change.isPending}>
          {submitLabel}
        </button>
        <ErrorMessage error={change.error} />
      </fieldset>
    </form>
  );
}
