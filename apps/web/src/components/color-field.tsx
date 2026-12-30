import { type ComponentProps, type ReactNode, useState } from "react";
import { connected, Field } from "./field.tsx";
import { ownUndo } from "./own-undo.ts";

type Props = Omit<ComponentProps<"input">, "type" | "value" | "onChange"> & {
  label: string;
  help?: string | undefined;
  /** As #rrggbb. */
  value: string;
  /** Called only with a valid color, as #rrggbb. */
  onChange: (color: string) => void;
  /** Shown when what was written is not a color. */
  invalidMessage: string;
  /** Colors one press away. */
  swatches: { name: string; color: string }[];
  /** Names the swatches as a group, after the label of the field. */
  swatchesLabel: string;
  /** Extra controls beside the inputs, such as a button that removes the color. */
  actions?: ReactNode;
};

type Draft = { text: string; of: string; isWrong: boolean };

const writtenColor = /^#?((?:[0-9a-f]{3}){1,2})$/i;

/** #aabbcc from #aabbcc, aabbcc, #abc or abc. */
function toHexColor(text: string) {
  const digits = writtenColor.exec(text.trim())?.[1]?.toLowerCase();
  if (!digits) return;
  return `#${digits.length === 3 ? digits.replace(/./g, "$&$&") : digits}`;
}

/** Three digits may be the start of six, so they only count once the field is done with. */
const isWhole = (text: string) => text.trim().replace("#", "").length === 6;

/** A color picker beside the color in writing, which can be typed, pasted and copied. */
export function ColorField({
  label,
  help,
  value,
  onChange,
  invalidMessage,
  swatches,
  swatchesLabel,
  actions,
  className,
  disabled,
  onBlur,
  onKeyDown,
  ...props
}: Props) {
  const [draft, setDraft] = useState<Draft>();
  // What was written stands only for the color it was written over, or the one it gave.
  const written = draft?.of === value ? draft : undefined;
  // Forgotten once the color changed elsewhere, so that undo and redo do not bring it back.
  if (draft && !written) setDraft(undefined);
  const isPending = written && !(isWhole(written.text) && toHexColor(written.text) === value);

  function write(text: string) {
    const color = toHexColor(text);
    const applied = color && isWhole(text) ? color : undefined;
    setDraft({ text, of: applied ?? value, isWrong: !color && !!written?.isWrong });
    if (applied && applied !== value) onChange(applied);
  }

  /** Returns whether what was written is a color. */
  function finish() {
    if (!written) return true;
    const color = toHexColor(written.text);
    if (!color) {
      setDraft({ ...written, isWrong: true });
      return false;
    }
    setDraft(undefined);
    if (color !== value) onChange(color);
    return true;
  }

  function choose(color: string) {
    setDraft(undefined);
    onChange(color);
  }

  return (
    <Field
      label={label}
      help={help}
      error={written?.isWrong ? invalidMessage : undefined}
      {...(className && { className })}
    >
      {(control) => (
        <div className="varanda-color">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="color"
              aria-label={label}
              disabled={disabled}
              value={value}
              onChange={(event) => choose(event.target.value)}
              className="varanda-input"
            />
            <input
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              {...props}
              {...(isPending && ownUndo)}
              {...connected(control, props["aria-describedby"])}
              type="text"
              disabled={disabled}
              value={written?.text ?? value}
              onChange={(event) => write(event.target.value)}
              onBlur={(event) => {
                finish();
                onBlur?.(event);
              }}
              onKeyDown={(event) => {
                // Enter also sends the form, which must not happen with what is not a color.
                if (event.key === "Enter" && !finish()) event.preventDefault();
                onKeyDown?.(event);
              }}
              className="varanda-input"
            />
            {actions}
          </div>
          {/* biome-ignore lint/a11y/useSemanticElements: a fieldset would need a visible legend */}
          <div
            role="group"
            aria-label={`${label}: ${swatchesLabel}`}
            className="varanda-color-swatches"
          >
            {swatches.map((swatch) => (
              <button
                key={swatch.name}
                type="button"
                aria-label={swatch.name}
                title={swatch.name}
                disabled={disabled}
                className="varanda-color-swatch"
                style={{ backgroundColor: swatch.color }}
                onClick={() => choose(swatch.color)}
              />
            ))}
          </div>
        </div>
      )}
    </Field>
  );
}
