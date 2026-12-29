import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { fetchVisit } from "../api.ts";
import { Button, Columns, HelpText, Panel, TextAreaField } from "../components/index.ts";
import type { Draft } from "./draft.ts";
import { networksIn, networksProblem, withNetwork } from "./networks.ts";
import { visitQueryKey } from "./use-settings.ts";

type Texts = Pick<Draft, "openNetworks" | "trustedProxies">;
type Props = { draft: Texts; onChange: (values: Partial<Texts>) => void };

/** From where the Page opens without a login. */
export function NetworkFields({
  id,
  failure,
  draft,
  onChange,
}: Props & { id?: string; failure?: ReactNode }) {
  const { t } = useTranslation();
  function errorOf(text: string) {
    const problem = networksProblem(text);
    return problem && t(`networks.${problem.kind}`, problem);
  }
  return (
    <Panel id={id} title={t("networks.title")}>
      {failure}
      <HelpText>{t("networks.help")}</HelpText>
      <Visit draft={draft} onChange={onChange} />
      <Columns count={2}>
        <TextAreaField
          label={t("networks.open")}
          help={t("networks.openHelp")}
          error={errorOf(draft.openNetworks)}
          rows={4}
          spellCheck={false}
          value={draft.openNetworks}
          onChange={(event) => onChange({ openNetworks: event.target.value })}
        />
        <TextAreaField
          label={t("fields.optional", { label: t("networks.proxies") })}
          help={t("networks.proxiesHelp")}
          error={errorOf(draft.trustedProxies)}
          rows={4}
          spellCheck={false}
          value={draft.trustedProxies}
          onChange={(event) => onChange({ trustedProxies: event.target.value })}
        />
      </Columns>
    </Panel>
  );
}

/** Says how Varanda sees this very visit, with what was last saved. */
function Visit({ draft, onChange }: Props) {
  const { t } = useTranslation();
  const visit = useQuery({ queryKey: visitQueryKey, queryFn: fetchVisit }).data;
  if (!visit) return null;
  const { address, verdict, suggestion } = visit;
  const list = verdict === "unknown-proxy" ? "trustedProxies" : "openNetworks";
  return (
    <div className="flex flex-col items-start gap-3">
      <p>
        {t("networks.seenAt", { address })} {t(`networks.verdicts.${verdict}`)}
      </p>
      {suggestion && !networksIn(draft[list]).includes(suggestion) && (
        <Button onClick={() => onChange({ [list]: withNetwork(draft[list], suggestion) })}>
          {t(list === "trustedProxies" ? "networks.addProxy" : "networks.add", { suggestion })}
        </Button>
      )}
    </div>
  );
}
