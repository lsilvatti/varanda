import { useMutation } from "@tanstack/react-query";
import type { Export, Settings } from "@varanda/contract";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { importExport } from "../api.ts";
import { Actions, Button, CheckboxField, Dialog, HelpText } from "../components/index.ts";
import { ErrorMessage } from "../shell/index.ts";
import { downloadExport, summaryOf, withNetworksOf } from "./export-file.ts";

type Props = { file: Export; settings: Settings; onClose: () => void };

/** Says what an Import brings and replaces, and offers a way back before it happens. */
export function ImportDialog({ file, settings, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const [takesNetworks, setTakesNetworks] = useState(true);
  const download = useMutation({ mutationFn: downloadExport });
  const replace = useMutation({
    mutationFn: () => importExport(takesNetworks ? file : withNetworksOf(file, settings)),
    // A new document, because everything on the screen came from the previous Configuration.
    onSuccess: () => window.location.assign("/"),
  });
  const { groups, services, servers, integrations, withoutPassword, withoutKey, ...rest } =
    summaryOf(file);
  const { hasJavaScript, openNetworks, trustedProxies } = rest;
  const exportedAt = new Date(file.exportedAt).toLocaleString(i18n.language, {
    dateStyle: "long",
    timeStyle: "short",
  });
  const hasWarnings = withoutPassword.length > 0 || withoutKey.length > 0 || hasJavaScript;
  const isBusy = replace.isPending || replace.isSuccess;
  return (
    <Dialog title={t("import.title")} onClose={onClose}>
      <form method="dialog" className="flex flex-col gap-4">
        <div className="varanda-import-summary">
          <p>{t("import.exportedAt", { exportedAt })}</p>
          <p>{t("import.content", { groups, services, servers, integrations })}</p>
        </div>
        <p>{t("import.replaces")}</p>
        {hasWarnings && (
          <div className="varanda-import-warnings">
            {withoutPassword.length > 0 && (
              <p>{t("import.withoutPassword", { servers: withoutPassword.join(", ") })}</p>
            )}
            {withoutKey.length > 0 && (
              <p>{t("import.withoutKey", { services: withoutKey.join(", ") })}</p>
            )}
            {hasJavaScript && <p>{t("import.javaScript")}</p>}
          </div>
        )}
        {openNetworks.length + trustedProxies.length > 0 && (
          <div className="flex flex-col gap-1">
            <CheckboxField
              label={t("import.takesNetworks")}
              checked={takesNetworks}
              onChange={(event) => setTakesNetworks(event.target.checked)}
            />
            {openNetworks.length > 0 && (
              <HelpText>
                {t("networks.open")}: {openNetworks.join(", ")}
              </HelpText>
            )}
            {trustedProxies.length > 0 && (
              <HelpText>
                {t("networks.proxies")}: {trustedProxies.join(", ")}
              </HelpText>
            )}
            <HelpText>{t("import.networksHelp")}</HelpText>
          </div>
        )}
        <div className="flex flex-col gap-2">
          <Button
            className="self-start"
            disabled={download.isPending}
            onClick={() => download.mutate()}
          >
            {t("import.exportCurrent")}
          </Button>
          {download.isSuccess && (
            <p role="status" className="varanda-help">
              {t("import.exported")}
            </p>
          )}
        </div>
        <ErrorMessage error={download.error ?? replace.error} />
        <Actions>
          <Button type="submit" disabled={isBusy}>
            {t("actions.cancel")}
          </Button>
          <Button variant="danger" disabled={isBusy} onClick={() => replace.mutate()}>
            {t("import.replace")}
          </Button>
        </Actions>
      </form>
    </Dialog>
  );
}
