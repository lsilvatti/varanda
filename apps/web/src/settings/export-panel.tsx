import { useMutation } from "@tanstack/react-query";
import type { Settings } from "@varanda/contract";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button, HelpText, Panel } from "../components/index.ts";
import { ErrorMessage } from "../shell/index.ts";
import { downloadExport, readExport } from "./export-file.ts";
import { ImportDialog } from "./import-dialog.tsx";

type Props = { id?: string; settings: Settings; hasUnsavedChanges: boolean };

export function ExportPanel({ id, settings, hasUnsavedChanges }: Props) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const download = useMutation({ mutationFn: downloadExport });
  const reading = useMutation({ mutationFn: readExport });
  return (
    <Panel id={id} title={t("export.title")}>
      <HelpText>{t("export.help")}</HelpText>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          disabled={hasUnsavedChanges || download.isPending}
          onClick={() => {
            reading.reset();
            download.mutate();
          }}
        >
          {t("export.export")}
        </Button>
        <Button
          disabled={hasUnsavedChanges || reading.isPending}
          onClick={() => {
            download.reset();
            input.current?.click();
          }}
        >
          {t("export.import")}
        </Button>
        {hasUnsavedChanges && <HelpText>{t("export.saveFirst")}</HelpText>}
      </div>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={({ target }) => {
          const [file] = target.files ?? [];
          if (file) reading.mutate(file);
          // Otherwise choosing the same file again, once corrected, would do nothing.
          target.value = "";
        }}
      />
      <ErrorMessage error={download.error ?? reading.error} />
      {reading.data && (
        <ImportDialog file={reading.data} settings={settings} onClose={() => reading.reset()} />
      )}
    </Panel>
  );
}
