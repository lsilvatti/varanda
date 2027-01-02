import { type ComponentProps, type ReactNode, useEffect, useId, useRef } from "react";
import { classes } from "./classes.ts";
import { HelpText } from "./text.tsx";

type Props<Value extends string> = Omit<ComponentProps<"fieldset">, "onChange"> & {
  label: string;
  help?: string;
  /**
   * A `mark` sets an option apart from the others: seen as a dot, and read after its name. A
   * `picture` stands above the name, and is decorative. With pictures, two rows are in sight and the
   * others are reached by scrolling.
   */
  options: {
    value: Value;
    label: string;
    mark?: string | undefined;
    picture?: ReactNode;
  }[];
  value: Value;
  onChange: (value: Value) => void;
};

/**
 * One of a few options, all of them in sight. For more than four, use a
 * `SelectField`, unless each has a picture to choose by.
 */
export function ChoiceField<Value extends string>(props: Props<Value>) {
  const { label, help, options, value, onChange, className, ...others } = props;
  const id = useId();
  const isPictured = options.some(({ picture }) => picture);
  const box = useRef<HTMLDivElement>(null);

  // The chosen one may be in a row out of sight, when the field appears (also by opening its tab,
  // until when it has no size) or when something else changes the value, such as Undo.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the value decides which one is checked.
  useEffect(() => {
    const element = box.current;
    if (!isPictured || !element) return;
    bringCheckedIntoSight(element);
    if (typeof ResizeObserver === "undefined") return;
    let wasShown = element.clientHeight > 0;
    const observer = new ResizeObserver(() => {
      const isShown = element.clientHeight > 0;
      if (isShown && !wasShown) bringCheckedIntoSight(element);
      wasShown = isShown;
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [isPictured, value]);

  return (
    <fieldset
      {...others}
      aria-describedby={help && id}
      className={classes("varanda-field", className)}
    >
      <legend className="varanda-label">{label}</legend>
      <div ref={box} className="varanda-choice" data-pictured={isPictured || undefined}>
        {options.map((option) => (
          <label key={option.value} className="varanda-choice-option">
            <input
              type="radio"
              name={id}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.picture}
            {option.label}
            {option.mark && (
              <>
                {" "}
                <span className="varanda-choice-mark">
                  <span className="sr-only">({option.mark})</span>
                </span>
              </>
            )}
          </label>
        ))}
      </div>
      {help && <HelpText id={id}>{help}</HelpText>}
    </fieldset>
  );
}

/** Scrolls only the box of the options, and only as far as needed. */
function bringCheckedIntoSight(box: HTMLElement) {
  const option = box.querySelector(":checked")?.parentElement;
  if (!option) return;
  const gap = 4;
  const top = option.offsetTop - gap;
  const bottom = option.offsetTop + option.offsetHeight + gap;
  if (top < box.scrollTop) box.scrollTop = top;
  else if (bottom > box.scrollTop + box.clientHeight) box.scrollTop = bottom - box.clientHeight;
}
