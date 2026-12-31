import {
  type ComponentProps,
  type ReactNode,
  type Ref,
  useId,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { Button, HelpText, Icon, ItemList, Title } from "../components/index.ts";

type Props<Row> = {
  title: string;
  help: string;
  helpId?: string;
  rows: Row[];
  keyOf: (row: Row) => string;
  /** What tells one row from the others, on screen and for its buttons. */
  nameOf: (row: Row, index: number) => string;
  minimum?: number;
  maximum: number;
  addLabel: string;
  addRef?: Ref<HTMLButtonElement>;
  addDescribedBy?: string | undefined;
  onAdd: () => void;
  onRemove: (row: Row) => void;
  /**
   * Leaves only the lines with the names at first, except for a row still to be written, so that a
   * row can be dragged over the others without leaving the screen.
   */
  isWritten?: (row: Row) => boolean;
  /** Before the name and before the button that removes, on the line that has both. */
  grip?: (row: Row, index: number) => ReactNode;
  tools?: (row: Row, index: number) => ReactNode;
  propsOf?: (row: Row) => ComponentProps<"li"> & { "data-dragged"?: true | undefined };
  children: (row: Row, index: number) => ReactNode;
};

/** The parts of a definition that there can be several of, each with fields of its own. */
export function DefinitionRows<Row>(props: Props<Row>) {
  const { title, help, helpId, rows, keyOf, nameOf, minimum = 0, maximum, addLabel } = props;
  const { addRef, addDescribedBy, onAdd, onRemove } = props;
  const { isWritten, grip, tools, propsOf, children } = props;
  const { t } = useTranslation();
  const list = useRef<HTMLOListElement>(null);
  const id = useId();
  const [closed, setClosed] = useState(
    () => new Set(isWritten ? rows.filter(isWritten).map(keyOf) : []),
  );
  const addButton = useRef<HTMLButtonElement>(null);
  useImperativeHandle(addRef, () => addButton.current as HTMLButtonElement);

  function setOpen(key: string, isOpen: boolean) {
    setClosed((current) => {
      const next = new Set(current);
      if (isOpen) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function add() {
    flushSync(onAdd);
    list.current?.lastElementChild?.querySelector<HTMLElement>("input, textarea")?.focus();
  }

  /** The button goes away with its row, and would take the focus with it. */
  function remove(row: Row, index: number) {
    flushSync(() => onRemove(row));
    const next = list.current?.children[index] ?? list.current?.lastElementChild;
    (next?.querySelector<HTMLElement>("[data-removes]") ?? addButton.current)?.focus();
  }

  return (
    <section className="flex flex-col gap-3">
      <div>
        <Title as="h3" size="small">
          {title}
        </Title>
        <HelpText id={helpId}>{help}</HelpText>
      </div>
      {rows.length > 0 && (
        <ItemList ref={list} aria-label={title}>
          {rows.map((row, index) => {
            const name = nameOf(row, index);
            const key = keyOf(row);
            const isOpen = !closed.has(key);
            const fieldsId = `${id}${key}`;
            return (
              <li
                key={key}
                {...propsOf?.(row)}
                className="varanda-definition-row border-line border-t py-2"
              >
                <fieldset
                  className="min-w-0"
                  // The browser leads to an invalid field right after this, but only to one in sight.
                  onInvalidCapture={() => flushSync(() => setOpen(key, true))}
                >
                  <legend className="sr-only">{name}</legend>
                  {/* The place is of this line alone: over the fields of another, the dragged one would go back and forth. */}
                  <div
                    data-place={index}
                    className="flex min-h-(--varanda-control-height) flex-wrap items-center"
                  >
                    {/* The buttons go below the name once there is no room for both. */}
                    <div className="flex min-w-0 flex-[1_1_9rem] items-center gap-1">
                      {grip?.(row, index)}
                      <span
                        aria-hidden="true"
                        className="min-w-0 flex-1 font-medium [overflow-wrap:anywhere]"
                      >
                        {name}
                      </span>
                    </div>
                    <div className="ml-auto flex">
                      {tools?.(row, index)}
                      {isWritten && (
                        <Button
                          shape="square"
                          variant="quiet"
                          aria-label={t("integrations.editor.fieldsOf", { name })}
                          aria-expanded={isOpen}
                          aria-controls={fieldsId}
                          onClick={() => setOpen(key, !isOpen)}
                        >
                          <Icon name="edit" />
                        </Button>
                      )}
                      {rows.length > minimum && (
                        <Button
                          shape="square"
                          variant="quiet"
                          data-removes=""
                          aria-label={t("integrations.editor.remove", { name })}
                          onClick={() => remove(row, index)}
                        >
                          <Icon name="close" />
                        </Button>
                      )}
                    </div>
                  </div>
                  <div id={fieldsId} hidden={!isOpen}>
                    <div className="flex flex-col gap-3 pt-1 pb-3">{children(row, index)}</div>
                  </div>
                </fieldset>
              </li>
            );
          })}
        </ItemList>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Button
          ref={addButton}
          disabled={rows.length >= maximum}
          aria-describedby={addDescribedBy}
          onClick={add}
        >
          {addLabel}
        </Button>
        <HelpText>{t("integrations.editor.upTo", { maximum })}</HelpText>
      </div>
    </section>
  );
}
