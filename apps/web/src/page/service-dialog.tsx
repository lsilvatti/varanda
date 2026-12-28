import type { Group, Service, ServiceRequest } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { addService, deleteService, updateService } from "../api.ts";
import { CheckboxField, Columns, InputField, SelectField } from "../components/index.ts";
import { DeleteButton } from "../shell/index.ts";
import { FormDialog } from "./form-dialog.tsx";
import { usePageChange } from "./use-page.ts";

type Props = {
  groups: Group[];
  /** The Group it is in, or the one it will be added to. */
  groupId: string;
  /** Leave out to add a new Service. */
  service?: Service | undefined;
  onClose: () => void;
};

export function ServiceDialog({ groups, groupId, service, onClose }: Props) {
  const { t } = useTranslation();
  const save = usePageChange((values: ServiceRequest) =>
    service ? updateService(service.id, values) : addService(values),
  );
  const remove = usePageChange(deleteService);

  return (
    <FormDialog
      title={service ? t("actions.editNamed", { name: service.name }) : t("service.add")}
      size="large"
      submitLabel={t(service ? "actions.save" : "actions.add")}
      isPending={save.isPending}
      error={save.error ?? remove.error}
      onSubmit={(fields, close) => save.mutate(valuesIn(fields), { onSuccess: close })}
      onClose={onClose}
      otherAction={
        service && (
          <DeleteButton
            name={service.name}
            disabled={remove.isPending}
            onDelete={() => remove.mutate(service.id, { onSuccess: onClose })}
          />
        )
      }
    >
      <Columns count={2}>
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
        <SelectField label={t("service.group")} name="groupId" defaultValue={groupId}>
          {groups.map((group) => (
            <option key={group.id} value={group.id}>
              {group.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          label={t("service.shownAs")}
          help={t("service.shownAsHelp")}
          name="shownAs"
          defaultValue={service?.shownAs}
        >
          <option value="banner">{t("service.banner")}</option>
          <option value="tile">{t("service.tile")}</option>
        </SelectField>
        <InputField
          label={t("service.checkAddress")}
          help={t("service.checkAddressHelp")}
          name="checkAddress"
          type="url"
          placeholder="http://"
          defaultValue={service?.checkAddress ?? ""}
          maxLength={2048}
        />
        <div>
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
        </div>
      </Columns>
    </FormDialog>
  );
}

const valuesIn = (fields: FormData): ServiceRequest => ({
  name: String(fields.get("name")),
  url: String(fields.get("url")),
  groupId: String(fields.get("groupId")),
  shownAs: fields.get("shownAs") === "tile" ? "tile" : "banner",
  isChecked: fields.has("isChecked"),
  checkAddress: String(fields.get("checkAddress")).trim() || null,
  acceptsInvalidCertificate: fields.has("acceptsInvalidCertificate"),
});
