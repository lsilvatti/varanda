import type { ReactNode } from "react";

type Props = {
  id: string;
  label: string;
  /** Describe the control with `${id}-help` when this is given. */
  help?: string;
  children: ReactNode;
};

export function Field({ id, label, help, children }: Props) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {children}
      {help && (
        <small id={`${id}-help`} className="text-muted text-sm">
          {help}
        </small>
      )}
    </div>
  );
}
