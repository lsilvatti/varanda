import { useTranslation } from "react-i18next";
import { Disclosure } from "../components/index.ts";
import type { DefinitionDraft } from "./definition-draft.ts";

type Props = {
  routes: DefinitionDraft["routes"];
};

const examples = ["field", "count", "filter", "sum", "crossRoute"] as const;

/** Collapsed-by-default JMESPath syntax reference with real examples using the draft's routes. */
export function SyntaxHelp({ routes }: Props) {
  const { t } = useTranslation();
  const route = routes[0]?.name || "data";
  const otherRoute = routes[1]?.name || "other";

  const expressions: Record<(typeof examples)[number], string> = {
    field: `${route}.stats.count`,
    count: `length(${route}.items)`,
    filter: `length(${route}.items[?state == 'active'])`,
    sum: `sum(${route}.items[].size)`,
    crossRoute: `${route}.total - ${otherRoute}.used`,
  };

  return (
    <Disclosure label={t("integrations.editor.syntax.title")} className="varanda-syntax-help">
      <dl className="flex flex-col gap-2.5 text-sm">
        {examples.map((kind) => (
          <div key={kind} className="flex min-w-0 flex-col gap-1">
            <dt className="text-muted">{t(`integrations.editor.syntax.examples.${kind}`)}</dt>
            <dd className="min-w-0">
              <code>{expressions[kind]}</code>
            </dd>
          </div>
        ))}
      </dl>
    </Disclosure>
  );
}
