import type { Group, Page, Service, ServiceRequest } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import {
  Button,
  CheckboxField,
  Columns,
  InputField,
  SelectField,
  Title,
} from "../components/index.ts";
import { ErrorMessage } from "../shell/index.ts";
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
          shownAs: service?.shownAs ?? "banner",
          isChecked: fields.has("isChecked"),
          checkAddress: String(fields.get("checkAddress")).trim() || null,
          acceptsInvalidCertificate: fields.has("acceptsInvalidCertificate"),
          groupId: service ? String(fields.get("groupId")) : groupId,
        };
        change.mutate(values, { onSuccess: () => service || form.reset() });
      }}
    >
      <fieldset>
        <Title as="legend" size="small" className="mb-3">
          {title}
        </Title>
        <Columns count={2} className="mb-3">
          <InputField
            label={t("service.name")}
            name="name"
            defaultValue={service?.name}
            maxLength={100}
            required
          />
          <InputField
            label={t("service.link")}
            name="url"
            type="url"
            placeholder="http://"
            defaultValue={service?.url}
            maxLength={2048}
            required
          />
          {service && (
            <SelectField label={t("service.group")} name="groupId" defaultValue={groupId}>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </SelectField>
          )}
          <InputField
            label={t("service.checkAddress")}
            help={t("service.checkAddressHelp")}
            name="checkAddress"
            type="url"
            placeholder="http://"
            defaultValue={service?.checkAddress ?? ""}
            maxLength={2048}
          />
        </Columns>
        <CheckboxField
          label={t("service.isChecked")}
          name="isChecked"
          defaultChecked={service?.isChecked ?? true}
        />
        <CheckboxField
          label={t("service.acceptsInvalidCertificate")}
          name="acceptsInvalidCertificate"
          defaultChecked={service?.acceptsInvalidCertificate}
        />
        <ErrorMessage error={change.error} />
        <Button type="submit" variant="primary" disabled={change.isPending} className="mt-2">
          {submitLabel}
        </Button>
      </fieldset>
    </form>
  );
}
