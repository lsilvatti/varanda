import { type Group, minimumGroupColumns, pageColumns } from "@varanda/contract";
import { useTranslation } from "react-i18next";
import { addGroup, deleteGroup, updateGroup } from "../api.ts";
import { Button, HelpText, InputField, SelectField } from "../components/index.ts";
import { FormDialog } from "./form-dialog.tsx";
import { usePageChange } from "./use-page.ts";

type Props = { group: Group; onClose: () => void };

const widths = Array.from(
  { length: pageColumns - minimumGroupColumns + 1 },
  (_, index) => minimumGroupColumns + index,
);

export function AddGroupDialog({ onClose }: Pick<Props, "onClose">) {
  const { t } = useTranslation();
  const add = usePageChange(addGroup);
  return (
    <FormDialog
      title={t("group.add")}
      submitLabel={t("actions.add")}
      isPending={add.isPending}
      error={add.error}
      onSubmit={(fields, close) => add.mutate({ name: nameIn(fields) }, { onSuccess: close })}
      onClose={onClose}
    >
      <NameField />
    </FormDialog>
  );
}

export function EditGroupDialog({ group, onClose }: Props) {
  const { t } = useTranslation();
  const { id, name, columns, services } = group;
  const update = usePageChange((fields: FormData) =>
    updateGroup(id, { name: nameIn(fields), columns: Number(fields.get("columns")) }),
  );
  const remove = usePageChange(() => deleteGroup(id));
  return (
    <FormDialog
      title={t("actions.editNamed", { name })}
      submitLabel={t("actions.save")}
      isPending={update.isPending}
      error={update.error ?? remove.error}
      onSubmit={(fields, close) => update.mutate(fields, { onSuccess: close })}
      onClose={onClose}
      otherAction={
        <Button
          disabled={services.length > 0 || remove.isPending}
          onClick={() => remove.mutate(undefined, { onSuccess: onClose })}
        >
          {t("actions.delete", { name })}
        </Button>
      }
    >
      <NameField defaultValue={name} />
      <SelectField
        label={t("group.width")}
        help={t("group.widthHelp")}
        name="columns"
        defaultValue={columns}
      >
        {widths.map((columns) => (
          <option key={columns} value={columns}>
            {t("group.columns", { columns, pageColumns })}
          </option>
        ))}
      </SelectField>
      {services.length > 0 && <HelpText>{t("group.deleteHelp")}</HelpText>}
    </FormDialog>
  );
}

function NameField({ defaultValue }: { defaultValue?: string }) {
  const { t } = useTranslation();
  return (
    <InputField
      label={t("group.name")}
      name="name"
      defaultValue={defaultValue}
      maxLength={100}
      required
    />
  );
}

const nameIn = (fields: FormData) => String(fields.get("name"));
