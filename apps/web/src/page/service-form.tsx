import type { Group, Page, Service, ServiceRequest } from "@varanda/contract";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { ErrorMessage } from "../error-message.tsx";
import { Field } from "../field.tsx";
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
        <legend className="mb-3 font-semibold text-lg">{title}</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={`${id}-name`} label={t("service.name")}>
            <input
              id={`${id}-name`}
              name="name"
              defaultValue={service?.name}
              maxLength={100}
              required
            />
          </Field>
          <Field id={`${id}-url`} label={t("service.link")}>
            <input
              id={`${id}-url`}
              name="url"
              type="url"
              placeholder="http://"
              defaultValue={service?.url}
              maxLength={2048}
              required
            />
          </Field>
          {service && (
            <Field id={`${id}-group`} label={t("service.group")}>
              <select id={`${id}-group`} name="groupId" defaultValue={groupId}>
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field
            id={`${id}-address`}
            label={t("service.checkAddress")}
            help={t("service.checkAddressHelp")}
          >
            <input
              id={`${id}-address`}
              name="checkAddress"
              type="url"
              placeholder="http://"
              aria-describedby={`${id}-address-help`}
              defaultValue={service?.checkAddress ?? ""}
              maxLength={2048}
            />
          </Field>
        </div>
        <label className="mt-3 flex min-h-11 items-center gap-2.5">
          <input name="isChecked" type="checkbox" defaultChecked={service?.isChecked ?? true} />
          {t("service.isChecked")}
        </label>
        <label className="flex min-h-11 items-center gap-2.5">
          <input
            name="acceptsInvalidCertificate"
            type="checkbox"
            defaultChecked={service?.acceptsInvalidCertificate}
          />
          {t("service.acceptsInvalidCertificate")}
        </label>
        <ErrorMessage error={change.error} />
        <button type="submit" disabled={change.isPending} className="mt-2">
          {submitLabel}
        </button>
      </fieldset>
    </form>
  );
}
