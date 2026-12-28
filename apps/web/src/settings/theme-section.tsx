import {
  type Appearance,
  builtInThemeIds,
  type ThemeChoice,
  type ThemeId,
} from "@varanda/contract";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { addTheme, chooseTheme, deleteTheme, updateTheme } from "../api.ts";
import { DeleteButton } from "../delete-button.tsx";
import { ErrorMessage } from "../error-message.tsx";
import { Field } from "../field.tsx";
import { QueryStatus } from "../query-status.tsx";
import { resolveTheme } from "../theme/current-theme.ts";
import { useAppearance, useAppearanceChange } from "../theme/use-appearance.ts";
import { ThemeForm } from "./theme-form.tsx";
import { ThemePreview } from "./theme-preview.tsx";
import { ThemeSchedule } from "./theme-schedule.tsx";

export function ThemeSection() {
  const { t } = useTranslation();
  const appearance = useAppearance();
  return (
    <section
      aria-labelledby="theme-title"
      className="varanda-panel flex flex-col gap-5 rounded-2xl bg-panel p-5"
    >
      <h3 id="theme-title" className="font-semibold text-xl">
        {t("theme.title")}
      </h3>
      {appearance.data ? (
        <>
          <Choice appearance={appearance.data} />
          <OwnThemes appearance={appearance.data} />
        </>
      ) : (
        <QueryStatus query={appearance} />
      )}
    </section>
  );
}

/** Built-in Themes have translated names. The others have the name the Administrator gave. */
function useThemeOptions({ themes }: Appearance): { id: ThemeId; name: string }[] {
  const { t } = useTranslation();
  return [...builtInThemeIds.map((id) => ({ id, name: t(`theme.names.${id}`) })), ...themes];
}

/** What is marked is saved at once, because the whole page shows the result right away. */
function Choice({ appearance }: { appearance: Appearance }) {
  const { t } = useTranslation();
  const options = useThemeOptions(appearance);
  const save = useAppearanceChange(chooseTheme);
  const { themes } = appearance;
  // Shows what was just chosen without waiting for the server.
  const [unsaved, setUnsaved] = useState<ThemeChoice>();
  const choice = unsaved ?? appearance.choice;
  function change(values: Partial<ThemeChoice>) {
    const changed = { ...choice, ...values };
    setUnsaved(changed);
    save.mutate(changed, { onSettled: () => setUnsaved(undefined) });
  }

  return (
    <>
      <label className="flex min-h-11 items-center gap-2.5 self-start">
        <input
          type="checkbox"
          checked={choice.changesWithTime}
          onChange={(event) => change({ changesWithTime: event.target.checked })}
        />
        {t("theme.changesWithTime")}
      </label>
      {choice.changesWithTime ? (
        <ThemeSchedule choice={choice} options={options} themes={themes} />
      ) : (
        <fieldset>
          <legend className="sr-only">{t("theme.title")}</legend>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {options.map(({ id, name }) => (
              <label
                key={id}
                className="flex cursor-pointer flex-col gap-2 rounded-2xl border-2 border-line p-2 has-checked:border-primary"
              >
                <ThemePreview {...resolveTheme(id, themes)} />
                <span className="flex items-center gap-2 px-1 pb-1 font-medium">
                  <input
                    type="radio"
                    name="themeId"
                    checked={choice.themeId === id}
                    onChange={() => change({ themeId: id })}
                  />
                  <span className="min-w-0 break-words">{name}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <ErrorMessage error={save.error} />
    </>
  );
}

function OwnThemes({ appearance }: { appearance: Appearance }) {
  const { t } = useTranslation();
  const options = useThemeOptions(appearance);
  const remove = useAppearanceChange(deleteTheme);
  const [openForm, setOpenForm] = useState<ThemeId | "new">();
  const [startingPoint, setStartingPoint] = useState<ThemeId>("morning");
  const { themes } = appearance;
  const edited = themes.find(({ id }) => id === openForm);
  const close = () => setOpenForm(undefined);

  if (edited) {
    return (
      <ThemeForm
        key={edited.id}
        title={t("theme.edit", { name: edited.name })}
        name={edited.name}
        startingPoint={resolveTheme(edited.id, themes)}
        request={(values) => updateTheme(edited.id, values)}
        onClose={close}
      />
    );
  }
  if (openForm === "new") {
    return (
      <ThemeForm
        title={t("theme.create")}
        startingPoint={resolveTheme(startingPoint, themes)}
        request={addTheme}
        onClose={close}
      />
    );
  }
  return (
    <div className="flex flex-col gap-4 border-line border-t pt-5">
      <h4 className="font-semibold text-lg">{t("theme.own")}</h4>
      {themes.length > 0 && (
        <ul className="flex flex-col gap-3">
          {themes.map(({ id, name }) => (
            <li
              key={id}
              className="flex flex-wrap items-center gap-2 [&>button]:border [&>button]:border-control"
            >
              <span className="mr-auto min-w-0 break-words font-medium">{name}</span>
              <button type="button" onClick={() => setOpenForm(id)}>
                {t("theme.edit", { name })}
              </button>
              <DeleteButton
                name={name}
                disabled={remove.isPending}
                onDelete={() => remove.mutate(id)}
              />
            </li>
          ))}
        </ul>
      )}
      <ErrorMessage error={remove.error} />
      <div className="flex max-w-md flex-wrap items-end gap-3">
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
    </div>
  );
}
