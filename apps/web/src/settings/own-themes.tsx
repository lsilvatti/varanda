import type { Theme, ThemeId } from "@varanda/contract";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { addTheme, deleteTheme, updateTheme } from "../api.ts";
import { DeleteButton } from "../delete-button.tsx";
import { ErrorMessage } from "../error-message.tsx";
import { Field } from "../field.tsx";
import { resolveTheme } from "../theme/current-theme.ts";
import { useAppearanceChange } from "../theme/use-appearance.ts";
import { Section } from "./section.tsx";
import { ThemeForm } from "./theme-form.tsx";
import { useThemeOptions } from "./theme-options.ts";

type Props = { themes: Theme[]; onDeleted: (id: ThemeId) => void };

export function OwnThemes({ themes, onDeleted }: Props) {
  const { t } = useTranslation();
  const options = useThemeOptions(themes);
  const remove = useAppearanceChange(deleteTheme);
  const [openForm, setOpenForm] = useState<ThemeId | "new">();
  const [startingPoint, setStartingPoint] = useState<ThemeId>("morning");
  const edited = themes.find(({ id }) => id === openForm);
  const close = () => setOpenForm(undefined);

  return (
    <Section title={t("theme.own")}>
      {themes.length > 0 && (
        <ul className="flex flex-col gap-3">
          {themes.map(({ id, name }) => (
            <li
              key={id}
              className="flex flex-wrap items-center gap-2 [&>button]:border [&>button]:border-control"
            >
              <span className="mr-auto min-w-0 break-words font-medium">{name}</span>
              <button
                type="button"
                aria-label={t("theme.edit", { name })}
                onClick={() => setOpenForm(id)}
              >
                {t("actions.edit")}
              </button>
              <DeleteButton
                name={name}
                isShort
                disabled={remove.isPending}
                onDelete={() => remove.mutate(id, { onSuccess: () => onDeleted(id) })}
              />
            </li>
          ))}
        </ul>
      )}
      <ErrorMessage error={remove.error} />
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <Field id="starting-point" label={t("theme.startFrom")}>
            <select
              id="starting-point"
              value={startingPoint}
              onChange={(event) => setStartingPoint(event.target.value as ThemeId)}
            >
              {options.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <button type="button" className="border border-control" onClick={() => setOpenForm("new")}>
          {t("theme.create")}
        </button>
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
    </Section>
  );
}
