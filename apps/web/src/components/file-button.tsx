import { type ComponentProps, useRef } from "react";
import { Button } from "./button.tsx";

type Props = ComponentProps<typeof Button> & {
  /** The types of file the picker offers. */
  accept: string;
  onFile: (file: File) => void;
};

/** An action that starts by choosing a file, which is not kept as the value of a field. */
export function FileButton({ accept, onFile, onClick, ...props }: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button
        {...props}
        onClick={(event) => {
          onClick?.(event);
          input.current?.click();
        }}
      />
      <input
        ref={input}
        type="file"
        accept={accept}
        hidden
        onChange={({ target }) => {
          const [file] = target.files ?? [];
          if (file) onFile(file);
          // Otherwise choosing the same file again, once corrected, would do nothing.
          target.value = "";
        }}
      />
    </>
  );
}
