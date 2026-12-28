import { type ReactNode, useId } from "react";

export function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="varanda-panel flex flex-col gap-5 rounded-2xl bg-panel p-5"
    >
      <h3 id={id} className="font-semibold text-xl">
        {title}
      </h3>
      {children}
    </section>
  );
}
