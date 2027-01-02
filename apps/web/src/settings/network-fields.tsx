import { useQuery } from "@tanstack/react-query";
import { maximumNetworks, type Visit as VisitInfo } from "@varanda/contract";
import { type ComponentProps, type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { fetchVisit } from "../api.ts";
import { Button, Disclosure, HelpText, Icon, Panel } from "../components/index.ts";
import type { Draft } from "./draft.ts";
import { NetworkList } from "./network-list.tsx";
import { isListed, networksOf } from "./networks.ts";
import { visitQueryKey } from "./use-settings.ts";

type Lists = Pick<Draft, "openNetworks" | "trustedProxies">;
type Props = Omit<ComponentProps<typeof Panel>, "onChange"> & {
  failure?: ReactNode;
  draft: Lists;
  saved: Lists;
  onChange: (values: Partial<Lists>) => void;
};

/** From where nobody has to log in, and after them whatever else is about access. */
export function NetworkFields({ failure, draft, saved, onChange, children, ...props }: Props) {
  const { t } = useTranslation();
  const visit = useQuery({ queryKey: visitQueryKey, queryFn: fetchVisit }).data;
  const proxiesDisclosure = useRef<HTMLDetailsElement>(null);
  const hasProxies = networksOf(draft.trustedProxies).length > 0;
  const [isProxiesOpen, setIsProxiesOpen] = useState(() => hasProxies);
  const isUnknownProxy = visit?.verdict === "unknown-proxy";

  useEffect(() => {
    if (isUnknownProxy) setIsProxiesOpen(true);
  }, [isUnknownProxy]);

  function openProxies() {
    // Open synchronously too, so the browser can focus an invalid field inside it.
    if (proxiesDisclosure.current) proxiesDisclosure.current.open = true;
    setIsProxiesOpen(true);
  }

  return (
    <Panel {...props}>
      {failure}
      {!props.description && <HelpText>{t("networks.help")}</HelpText>}
      <Visit visit={visit} draft={draft} onChange={onChange} onAddProxy={openProxies} />
      <div className="varanda-settings-group">
        <NetworkList
          title={t("networks.open")}
          emptyText={t("networks.openEmpty")}
          fieldLabel={t("networks.newNetwork")}
          addLabel={t("networks.addNetwork")}
          list={draft.openNetworks}
          saved={saved.openNetworks.listed}
          onChange={(openNetworks) => onChange({ openNetworks })}
        />
      </div>
      <Disclosure
        ref={proxiesDisclosure}
        label={t("networks.usesProxy")}
        mark={hasProxies ? t("server.customized") : undefined}
        open={isProxiesOpen}
        onToggle={(event) => setIsProxiesOpen(event.currentTarget.open)}
      >
        <NetworkList
          title={t("networks.proxies")}
          help={t("networks.proxiesHelp")}
          fieldLabel={t("networks.newProxy")}
          addLabel={t("networks.addNewProxy")}
          list={draft.trustedProxies}
          saved={saved.trustedProxies.listed}
          onChange={(trustedProxies) => onChange({ trustedProxies })}
          onInvalid={openProxies}
        />
      </Disclosure>
      {children}
    </Panel>
  );
}

/** Says how Varanda sees this very visit, with what was last saved. */
function Visit({
  visit,
  draft,
  onChange,
  onAddProxy,
}: {
  visit: VisitInfo | undefined;
  draft: Lists;
  onChange: (values: Partial<Lists>) => void;
  onAddProxy: () => void;
}) {
  const { t } = useTranslation();
  if (!visit) return null;
  const { address, verdict, suggestion } = visit;
  const name = verdict === "unknown-proxy" ? "trustedProxies" : "openNetworks";
  const list = draft[name];
  // Saving would send a network left in the field, so it is not suggested again.
  const canAdd = suggestion && !isListed(networksOf(list), suggestion);
  return (
    <div className="varanda-settings-callout">
      <div className="varanda-settings-callout-body">
        <span className="varanda-catalog-icon" aria-hidden="true">
          <Icon name="shield" />
        </span>
        <p className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          {t("networks.seenAt", { address })} {t(`networks.verdicts.${verdict}`)}
        </p>
      </div>
      {canAdd && list.listed.length < maximumNetworks && (
        <Button
          variant="primary"
          onClick={() => {
            onChange({ [name]: { ...list, listed: [...list.listed, suggestion] } });
            if (name === "trustedProxies") onAddProxy();
          }}
        >
          {t(name === "trustedProxies" ? "networks.addProxy" : "networks.add", { suggestion })}
        </Button>
      )}
    </div>
  );
}
