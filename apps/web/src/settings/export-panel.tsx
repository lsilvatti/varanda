import { useMutation } from "@tanstack/react-query";
import type { Settings } from "@varanda/contract";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { Button, FileButton, HelpText, Panel } from "../components/index.ts";
import { ErrorMessage } from "../shell/index.ts";
import { downloadExport, readExport } from "./export-file.ts";
import { ImportDialog } from "./import-dialog.tsx";
import { jsonFileTypes } from "./json-file.ts";

type Props = ComponentProps<typeof Panel> & { settings: Settings; hasUnsavedChanges: boolean };

export function ExportPanel({ settings, hasUnsavedChanges, ...props }: Props) {
  const { t } = useTranslation();
  const download = useMutation({ mutationFn: downloadExport });
  const reading = useMutation({ mutationFn: readExport });
  return (
    <Panel {...props}>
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
        <FileButton
          accept={jsonFileTypes}
          disabled={hasUnsavedChanges}
          isBusy={reading.isPending}
          onClick={() => download.reset()}
          onFile={(file) => reading.mutate(file)}
        >
          {t("export.import")}
        </FileButton>
        {hasUnsavedChanges && <HelpText>{t("export.saveFirst")}</HelpText>}
      </div>
      <ErrorMessage error={download.error ?? reading.error} />
      {reading.data && (
        <ImportDialog file={reading.data} settings={settings} onClose={() => reading.reset()} />
      )}
    </Panel>
  );
}
