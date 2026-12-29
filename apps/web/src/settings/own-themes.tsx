import type { Theme, ThemeId } from "@varanda/contract";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { addTheme, deleteTheme, updateTheme } from "../api.ts";
import { Button, HelpText, ItemList, ItemRow, Panel, SelectField } from "../components/index.ts";
import { DeleteButton, ErrorMessage } from "../shell/index.ts";
import { resolveTheme } from "../theme/current-theme.ts";
import { useAppearanceChange } from "../theme/use-appearance.ts";
import { ThemeForm } from "./theme-form.tsx";
import { useThemeOptions } from "./theme-options.ts";

type Props = { id?: string; themes: Theme[]; onDeleted: (id: ThemeId) => void };

export function OwnThemes({ id, themes, onDeleted }: Props) {
  const { t } = useTranslation();
  const options = useThemeOptions(themes);
  const remove = useAppearanceChange(deleteTheme);
  const [openForm, setOpenForm] = useState<ThemeId | "new">();
  const [startingPoint, setStartingPoint] = useState<ThemeId>("morning");
  const edited = themes.find(({ id }) => id === openForm);
  const close = () => setOpenForm(undefined);

  return (
    <Panel id={id} title={t("theme.own")}>
      <HelpText>{t("theme.ownHelp")}</HelpText>
      {themes.length > 0 && (
        <ItemList>
          {themes.map(({ id, name }) => (
            <ItemRow key={id} name={name}>
              <Button aria-label={t("theme.edit", { name })} onClick={() => setOpenForm(id)}>
                {t("actions.edit")}
              </Button>
              <DeleteButton
                name={name}
                isShort
                disabled={remove.isPending}
                onDelete={() => remove.mutate(id, { onSuccess: () => onDeleted(id) })}
              />
            </ItemRow>
          ))}
        </ItemList>
      )}
      <ErrorMessage error={remove.error} />
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <SelectField
            label={t("theme.startFrom")}
            value={startingPoint}
            onChange={(event) => setStartingPoint(event.target.value as ThemeId)}
          >
            {options.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </SelectField>
        </div>
        <Button onClick={() => setOpenForm("new")}>{t("theme.create")}</Button>
      </div>
      {edited && (
        <ThemeForm
          title={t("theme.edit", { name: edited.name })}
          name={edited.name}
          startingPoint={resolveTheme(edited.id, themes)}
          request={(values) => updateTheme(edited.id, values)}
          onClose={close}
        />
      )}
      {openForm === "new" && (
        <ThemeForm
          title={t("theme.create")}
          startingPoint={resolveTheme(startingPoint, themes)}
          request={addTheme}
          onClose={close}
        />
      )}
    </Panel>
  );
}
