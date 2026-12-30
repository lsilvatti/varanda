import { useQuery } from "@tanstack/react-query";
import { maximumNetworks } from "@varanda/contract";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { fetchVisit } from "../api.ts";
import { Button, Columns, HelpText, Panel } from "../components/index.ts";
import type { Draft } from "./draft.ts";
import { NetworkList } from "./network-list.tsx";
import { isListed, networksOf } from "./networks.ts";
import { visitQueryKey } from "./use-settings.ts";

type Lists = Pick<Draft, "openNetworks" | "trustedProxies">;
type Props = { draft: Lists; onChange: (values: Partial<Lists>) => void };

/** From where the Page opens without a login. */
export function NetworkFields({
  id,
  failure,
  draft,
  onChange,
}: Props & { id?: string; failure?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <Panel id={id} title={t("networks.title")}>
      {failure}
      <HelpText>{t("networks.help")}</HelpText>
      <Visit draft={draft} onChange={onChange} />
      <Columns count={2}>
        <NetworkList
          title={t("networks.open")}
          help={t("networks.openHelp")}
          fieldLabel={t("networks.newNetwork")}
          addLabel={t("networks.addNetwork")}
          list={draft.openNetworks}
          onChange={(openNetworks) => onChange({ openNetworks })}
        />
        <NetworkList
          title={t("fields.optional", { label: t("networks.proxies") })}
          help={t("networks.proxiesHelp")}
          fieldLabel={t("networks.newProxy")}
          addLabel={t("networks.addNewProxy")}
          list={draft.trustedProxies}
          onChange={(trustedProxies) => onChange({ trustedProxies })}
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
  const name = verdict === "unknown-proxy" ? "trustedProxies" : "openNetworks";
  const list = draft[name];
  // Saving would send a network left in the field, so it is not suggested again.
  const canAdd = suggestion && !isListed(networksOf(list), suggestion);
  return (
    <div className="flex flex-col items-start gap-3">
      <p>
        {t("networks.seenAt", { address })} {t(`networks.verdicts.${verdict}`)}
      </p>
      {canAdd && list.listed.length < maximumNetworks && (
        <Button
          onClick={() => onChange({ [name]: { ...list, listed: [...list.listed, suggestion] } })}
        >
          {t(name === "trustedProxies" ? "networks.addProxy" : "networks.add", { suggestion })}
        </Button>
      )}
    </div>
  );
}
