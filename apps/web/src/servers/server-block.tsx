import type { Server, ServerReport, UsageMoment } from "@varanda/contract";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { classes, LoadingText } from "../components/index.ts";
import { BlockContent } from "../page/block-content.tsx";
import { blockStyle, headingId } from "../page/block-layout.ts";
import { useMoment } from "../page/status-text.tsx";
import { useMeasures } from "../use-measures.ts";
import { blockContent, type Figure } from "./figure-list.ts";
import { UsageDrawing } from "./usage-drawing.tsx";
import { useServerReport } from "./use-server-report.ts";

type Props = ComponentProps<"section"> & {
  server: Server;
  surface: CSSProperties;
  isSaved?: boolean;
  /** The name, with whatever goes beside it. */
  heading: ReactNode;
  /** Shows only the heading. Undefined for one that cannot be collapsed. */
  isCollapsed?: boolean | undefined;
};

/** The figures of one server, in its place on the Page. */
export function ServerBlock(props: Props) {
  const { server, surface, isSaved, heading, isCollapsed, className, style, ...others } = props;
  const { id, name, columns, figuresShownAs, layout } = server;
  const report = useServerReport(server, isSaved);
  return (
    <section
      {...others}
      aria-labelledby={headingId(id)}
      data-id={id}
      data-name={name}
      data-columns={columns}
      data-status={report.state}
      data-shown-as={figuresShownAs}
      data-layout={layout}
      data-collapsed={isCollapsed || undefined}
      className={classes("varanda-block varanda-server varanda-surface", className)}
      style={{ ...blockStyle(columns), ...surface, ...style }}
    >
      {heading}
      <BlockContent isCollapsed={isCollapsed}>
        <ServerContent server={server} report={report} isSaved={isSaved} />
      </BlockContent>
    </section>
  );
}

type ContentProps = { server: Server; report: ServerReport; isSaved: boolean | undefined };

function ServerContent({ server, report, isSaved }: ContentProps) {
  const { state, offlineSince, figures, history } = report;
  const isPasswordMissing = server.password.kind === "missing";
  const { t } = useTranslation();
  const measures = useMeasures();
  const momentOf = useMoment();
  const content = figures && blockContent(figures, server);
  return (
    <>
      {content && (
        <>
          <FigureItems figures={content.above} history={history} />
          {content.uptimeInSeconds !== null && (
            <p className="varanda-server-note">
              {t("server.uptime", { duration: measures.duration(content.uptimeInSeconds) })}
            </p>
          )}
          <FigureItems figures={content.below} history={history} />
        </>
      )}
      {isPasswordMissing && <p className="varanda-server-note">{t("server.passwordMissing")}</p>}
      {state === "offline" && !isPasswordMissing && (
        <p className="varanda-server-note">
          {t("server.offline", { since: offlineSince && momentOf(offlineSince) })}
        </p>
      )}
      {state === "unknown" && !isPasswordMissing && isSaved === false && (
        <p className="varanda-server-note">{t("server.untested")}</p>
      )}
      {state === "unknown" && !isPasswordMissing && isSaved !== false && (
        <LoadingText className="varanda-server-note">{t("server.waiting")}</LoadingText>
      )}
    </>
  );
}

type FiguresProps = { figures: Figure[]; history: UsageMoment[] };

const FigureItems = ({ figures, history }: FiguresProps) =>
  figures.length > 0 && (
    <dl className="varanda-figures">
      {figures.map((figure) => (
        <FigureItem key={figure.id} figure={figure} history={history} />
      ))}
    </dl>
  );

type FigureProps = { figure: Figure; history: UsageMoment[] };

function FigureItem({ figure, history }: FigureProps) {
  const { kind, direction, name, shownAs, model, usedPercent, isAlmostFull, amount } = figure;
  const { temperatureInCelsius: temperature, memoryUsedPercent: memory, bytesPerSecond } = figure;
  const { t } = useTranslation();
  const measures = useMeasures();
  const step = kind === "memory" ? 1024 : 1000;
  const details = [
    amount &&
      t("server.amount", {
        used: measures.bytes(amount.usedBytes, step),
        total: measures.bytes(amount.totalBytes, step),
      }),
    typeof memory === "number" && t("server.gpuMemory", { value: measures.percent(memory) }),
    typeof temperature === "number" && measures.temperature(temperature),
  ].filter(Boolean);
  const almostFullMark = isAlmostFull ? (
    <>
      <span aria-hidden="true" title={t("server.almostFull")}>
        {" !"}
      </span>
      <span className="sr-only"> ({t("server.almostFull")})</span>
    </>
  ) : null;
  const value =
    typeof bytesPerSecond === "number"
      ? measures.speed(bytesPerSecond)
      : usedPercent !== null && measures.percent(usedPercent);
  return (
    <div
      className="varanda-figure"
      data-kind={kind}
      data-direction={direction}
      data-shown-as={shownAs}
      data-is-almost-full={isAlmostFull || undefined}
    >
      <dt className="varanda-figure-name">
        {name ?? t(`server.figures.${direction ?? kind}`)}
        {shownAs === "ring" && almostFullMark}
      </dt>
      <dd className="varanda-figure-value">
        {value || "–"}
        {shownAs !== "ring" && almostFullMark}
      </dd>
      {model && <dd className="varanda-figure-model">{model}</dd>}
      <UsageDrawing figure={figure} history={history} />
      {details.length > 0 && <dd className="varanda-figure-details">{details.join(" · ")}</dd>}
    </div>
  );
}
