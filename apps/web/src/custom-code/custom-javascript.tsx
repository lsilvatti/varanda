import { useEffect } from "react";
import { useSettings } from "../settings/use-settings.ts";

let hasRun = false;

/** Runs the custom JavaScript once, when the Page is already in the document. */
export function CustomJavaScript() {
  const code = useSettings().data?.customJavaScript;

  useEffect(() => {
    if (!code || hasRun) return;
    hasRun = true;
    const script = document.createElement("script");
    // Named, so that the browser can say where an error is.
    script.textContent = `${code}\n//# sourceURL=custom.js`;
    document.body.append(script);
  }, [code]);

  return null;
}

/** Code that started cannot be stopped, so other screens need a document of their own. */
export const needsNewDocument = () => hasRun;

export function NewDocument() {
  useEffect(() => window.location.reload(), []);
  return null;
}
