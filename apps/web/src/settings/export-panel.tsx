import { useMutation } from "@tanstack/react-query";
import type { Settings } from "@varanda/contract";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { Button, FileButton, HelpText, Panel } from "../components/index.ts";
import type { Section } from "../settings-address.ts";
import { ErrorMessage } from "../shell/index.ts";
import { downloadExport, readExport } from "./export-file.ts";
import { ImportDialog } from "./import-dialog.tsx";
import { jsonFileTypes } from "./json-file.ts";

type Props = ComponentProps<typeof Panel> & {
  settings: Settings;
  hasUnsavedChanges: boolean;
  unsavedSections?: { id: Section; title: string }[];
  onOpenSection?: (section: Section) => void;
};

export function ExportPanel({
  settings,
  hasUnsavedChanges,
  unsavedSections = [],
  onOpenSection,
  ...props
}: Props) {
  const { t } = useTranslation();
  const download = useMutation({ mutationFn: downloadExport });
  const reading = useMutation({ mutationFn: readExport });
  const firstUnsaved = unsavedSections[0];
  return (
    <Panel {...props}>
      {hasUnsavedChanges && (
        <div className="varanda-settings-notice">
          <p className="min-w-0 flex-1">
            {unsavedSections.length > 0
              ? t("export.saveFirstIn", {
                  sections: unsavedSections.map(({ title }) => title),
                })
              : t("export.saveFirst")}
          </p>
          {firstUnsaved && onOpenSection && (
            <Button onClick={() => onOpenSection(firstUnsaved.id)}>
              {t("export.openUnsaved", { section: firstUnsaved.title })}
            </Button>
          )}
        </div>
      )}
      <div className="varanda-settings-pair">
        <div className="varanda-settings-card justify-between">
          <div className="flex flex-col gap-2">
            <h4 className="varanda-settings-card-title">{t("export.exportCardTitle")}</h4>
            <HelpText>{t("export.help")}</HelpText>
          </div>
          <div>
            <Button
              variant="primary"
              disabled={hasUnsavedChanges || download.isPending}
              onClick={() => {
                reading.reset();
                download.mutate();
              }}
            >
              {t("export.export")}
            </Button>
          </div>
        </div>
        <div className="varanda-settings-card justify-between">
          <div className="flex flex-col gap-2">
            <h4 className="varanda-settings-card-title">{t("export.importCardTitle")}</h4>
            <HelpText>{t("export.importHelp")}</HelpText>
          </div>
          <div>
            <FileButton
              accept={jsonFileTypes}
              disabled={hasUnsavedChanges}
              isBusy={reading.isPending}
              onClick={() => download.reset()}
              onFile={(file) => reading.mutate(file)}
            >
              {t("export.import")}
            </FileButton>
          </div>
        </div>
      </div>
      <ErrorMessage error={download.error ?? reading.error} />
      {reading.data && (
        <ImportDialog file={reading.data} settings={settings} onClose={() => reading.reset()} />
      )}
    </Panel>
  );
}
