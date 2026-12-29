import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { type Icon, imageTypes, type Service } from "@varanda/contract";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { searchIcons } from "../api.ts";
import {
  Button,
  CheckboxField,
  Disclosure,
  HelpText,
  InputField,
  LoadingText,
} from "../components/index.ts";
import { ErrorMessage } from "../shell/index.ts";
import { chooseIcon, uploadIcon } from "./choose-icon.ts";

type Props = {
  service: Service;
  /** The action tells which changes are undone together. */
  onChange: (values: Partial<Service>, action: string) => void;
};

export function IconField({ service, onChange }: Props) {
  const { t } = useTranslation();
  const { icon, name, hasIconBackground } = service;
  const [typed, setTyped] = useState<string>();
  const text = useSettled(typed ?? name);
  const search = useQuery({
    queryKey: ["icons", text],
    queryFn: () => searchIcons(text),
    enabled: text.trim() !== "",
    placeholderData: keepPreviousData,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });
  const change = (icon: Icon | null) => onChange({ icon }, "icon");
  const choose = useMutation({ mutationFn: chooseIcon, onSuccess: change });
  const upload = useMutation({ mutationFn: uploadIcon, onSuccess: change });
  // Until the answer arrives, the previous one stays in sight but no longer says what is meant.
  const current = search.isPlaceholderData || text !== (typed ?? name) ? undefined : search.data;
  const isBusy = choose.isPending || upload.isPending;
  const suggestion = !icon && typed === undefined ? current?.exact : undefined;

  return (
    <>
      {suggestion && (
        <Button className="self-start" disabled={isBusy} onClick={() => choose.mutate(suggestion)}>
          {t("icon.useSuggestion", { name: titleOf(suggestion) })}
        </Button>
      )}
      <Disclosure label={t("icon.title")}>
        <InputField
          type="search"
          label={t("icon.search")}
          help={t("icon.searchHelp")}
          value={typed ?? name}
          autoComplete="off"
          maxLength={100}
          onChange={(event) => setTyped(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            // Instead of closing the panel.
            event.preventDefault();
            const [first] = current?.names ?? [];
            if (first && !isBusy) choose.mutate(first);
          }}
        />
        {search.isLoading && <LoadingText>{t("app.loading")}</LoadingText>}
        {search.data && text.trim() !== "" && (
          <IconNames names={search.data.names} disabled={isBusy} onChoose={choose.mutate} />
        )}
        <InputField
          type="file"
          label={t("icon.upload")}
          help={t("icon.uploadHelp")}
          accept={imageTypes.join()}
          disabled={isBusy}
          onChange={({ target }) => {
            const [file] = target.files ?? [];
            if (file) upload.mutate(file);
            // Lets the same file be chosen again.
            target.value = "";
          }}
        />
        {icon && (
          <>
            <CheckboxField
              label={t("icon.hasBackground")}
              checked={hasIconBackground}
              onChange={(event) =>
                onChange({ hasIconBackground: event.target.checked }, "hasIconBackground")
              }
            />
            <Button className="self-start" onClick={() => change(null)}>
              {t("icon.remove")}
            </Button>
          </>
        )}
        <ErrorMessage error={choose.error ?? upload.error ?? search.error} />
      </Disclosure>
    </>
  );
}

type NamesProps = { names: string[]; disabled: boolean; onChoose: (name: string) => void };

function IconNames({ names, disabled, onChoose }: NamesProps) {
  const { t } = useTranslation();
  if (names.length === 0) return <HelpText role="status">{t("icon.noMatch")}</HelpText>;
  return (
    <ul aria-label={t("icon.results")} className="varanda-icon-names">
      {names.map((name) => (
        <li key={name}>
          <Button disabled={disabled} onClick={() => onChoose(name)}>
            {titleOf(name)}
          </Button>
        </li>
      ))}
    </ul>
  );
}

/** The collection writes "home-assistant". */
const titleOf = (name: string) =>
  name.replaceAll("-", " ").replace(/(^| )\p{L}/gu, (start) => start.toUpperCase());

/** Follows a text once typing pauses. */
function useSettled(text: string) {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), 250);
    return () => clearTimeout(timer);
  }, [text]);
  return settled;
}
