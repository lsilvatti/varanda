import { maximumNetworks } from "@varanda/contract";
import { type ClipboardEvent, type MouseEvent, useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Field, HelpText, Icon, ItemList, ItemRow, Title } from "../components/index.ts";
import {
  isListed,
  type NetworkList as List,
  networksIn,
  type Refusal,
  refusedIn,
  spanOf,
  withTypedAdded,
} from "./networks.ts";

/** In the order they are explained. */
const refusals: Refusal[] = ["invalid", "notPrivate", "repeated", "tooMany"];

type Props = {
  title: string;
  help?: string;
  emptyText?: string;
  fieldLabel: string;
  addLabel: string;
  list: List;
  saved: string[];
  onChange: (list: List) => void;
  onInvalid?: () => void;
};

/** Networks that Varanda accepts, and a field to add more. */
export function NetworkList({
  title,
  help,
  emptyText,
  fieldLabel,
  addLabel,
  list,
  saved,
  onChange,
  onInvalid,
}: Props) {
  const { t } = useTranslation();
  const titleId = useId();
  const field = useRef<HTMLInputElement>(null);
  // Nobody is corrected while still typing, only after trying to add or to save.
  const [isChecked, setIsChecked] = useState(false);

  const refused = refusedIn(list);
  const problem = refusals
    .flatMap((refusal) => {
      const networks = refused[refusal]?.join(", ");
      return networks ? [t(`networks.${refusal}`, { networks, maximumNetworks })] : [];
    })
    .join(" ");

  // Before it is shown, the problem already keeps the form from being sent. On every render,
  // because the field clears it when it stops showing an error.
  useEffect(() => field.current?.setCustomValidity(problem));

  function describe(network: string) {
    const span = spanOf(network);
    if (!span) return undefined;
    if (span === "single") return t("networks.singleAddress");
    return t("networks.range", span);
  }

  function add(typed = list.typed) {
    onChange(withTypedAdded({ ...list, typed }));
    setIsChecked(true);
    field.current?.focus();
  }

  /** Several are added at once. One alone is left to the browser, so that it can be corrected. */
  function paste(event: ClipboardEvent<HTMLInputElement>) {
    const text = event.clipboardData.getData("text");
    if (networksIn(text).length < 2) return;
    event.preventDefault();
    const { value, selectionStart, selectionEnd } = event.currentTarget;
    const before = value.slice(0, selectionStart ?? value.length);
    add(before + text + value.slice(selectionEnd ?? value.length));
  }

  function remove(event: MouseEvent<HTMLButtonElement>, removed: string) {
    const nextRow = event.currentTarget.closest("li")?.nextElementSibling;
    (nextRow?.querySelector("button") ?? field.current)?.focus();
    onChange({ ...list, listed: list.listed.filter((network) => network !== removed) });
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div>
        <Title as="h4" size="small" id={titleId}>
          {title}
        </Title>
        {help && <HelpText>{help}</HelpText>}
      </div>
      {/* Adding and removing change what is elsewhere, which only sight would tell. */}
      <p aria-live="polite" className="sr-only">
        {t("networks.total", { title, total: list.listed.length })}
      </p>
      {list.listed.length > 0 ? (
        <ItemList aria-labelledby={titleId}>
          {list.listed.map((network) => (
            <ItemRow
              key={network}
              name={network}
              detail={describe(network)}
              note={isListed(saved, network) ? undefined : t("networks.appliesOnceSaved")}
              keepsOneLine
            >
              <Button
                shape="square"
                variant="quiet"
                aria-label={t("networks.remove", { network })}
                onClick={(event) => remove(event, network)}
              >
                <Icon name="close" />
              </Button>
            </ItemRow>
          ))}
        </ItemList>
      ) : (
        emptyText && <HelpText>{emptyText}</HelpText>
      )}
      <Field label={fieldLabel} error={isChecked && problem ? problem : undefined}>
        {(control) => (
          <div className="flex flex-col gap-2 @min-[35rem]:flex-row">
            <input
              {...control}
              ref={field}
              className="varanda-input min-w-0 @min-[35rem]:flex-1"
              placeholder="192.168.1.0/24"
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              value={list.typed}
              onChange={(event) => {
                setIsChecked(false);
                onChange({ ...list, typed: event.target.value });
              }}
              onInvalid={() => {
                setIsChecked(true);
                onInvalid?.();
              }}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                // Enter would otherwise save the Settings.
                event.preventDefault();
                add();
              }}
              onPaste={paste}
            />
            <Button aria-label={addLabel} onClick={() => add()}>
              {t("networks.addTyped")}
            </Button>
          </div>
        )}
      </Field>
    </div>
  );
}
