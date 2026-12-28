import { useEffect } from "react";
import { useSettings } from "../settings/use-settings.ts";

let hasRun = false;

/** Runs the custom JavaScript once, in order, when the Page is already in the document. */
export function CustomJavaScript() {
  const codes = useSettings().data?.customJavaScript;

  useEffect(() => {
    if (!codes?.length || hasRun) return;
    hasRun = true;
    // One element for each, so that an error in one does not stop the next.
    for (const { name, content } of codes) {
      const script = document.createElement("script");
      // Named, so that the browser can say where an error is.
      script.textContent = `${content}\n//# sourceURL=custom/${name.replaceAll(/\s+/g, "-")}.js`;
      document.body.append(script);
    }
  }, [codes]);

  return null;
}

/** Code that started cannot be stopped, so other screens need a document of their own. */
export const needsNewDocument = () => hasRun;

export function NewDocument() {
  useEffect(() => window.location.reload(), []);
  return null;
}
