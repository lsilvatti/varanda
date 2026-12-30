import type { Server, UsageMoment } from "@varanda/contract";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { classes, LoadingText } from "../components/index.ts";
import { blockStyle, headingId } from "../page/block-layout.ts";
import { useMoment } from "../page/status-text.tsx";
import { useMeasures } from "../use-measures.ts";
import { type Figure, figureList } from "./figure-list.ts";
import { UsageDrawing } from "./usage-drawing.tsx";
import { useServerReport } from "./use-server-report.ts";

type Props = ComponentProps<"section"> & {
  server: Server;
  surface: CSSProperties;
  isSaved?: boolean;
  /** The name, with whatever goes beside it. */
  heading: ReactNode;
};

/** The figures of one server, in its place on the Page. */
export function ServerBlock(props: Props) {
  const { server, surface, isSaved, heading, className, style, ...others } = props;
  const { id, name, columns, figuresShownAs, hiddenFigures } = server;
  const isPasswordMissing = server.password.kind === "missing";
  const { t } = useTranslation();
  const measures = useMeasures();
  const momentOf = useMoment();
  const { state, offlineSince, figures, history } = useServerReport(server, isSaved);
  const shownFigures = figures ? figureList(figures, server) : [];
  const uptime = hiddenFigures.includes("uptime") ? null : (figures?.uptimeInSeconds ?? null);
  return (
    <section
      {...others}
      aria-labelledby={headingId(id)}
      data-id={id}
      data-name={name}
      data-columns={columns}
      data-status={state}
      data-shown-as={figuresShownAs}
      className={classes("varanda-block varanda-server varanda-surface", className)}
      style={{ ...blockStyle(columns), ...surface, ...style }}
    >
      {heading}
      {shownFigures.length > 0 && (
        <dl className="varanda-figures">
          {shownFigures.map((figure) => (
            <FigureItem
              key={figure.id}
              figure={figure}
              shownAs={figuresShownAs}
              history={history}
            />
          ))}
        </dl>
      )}
      {uptime !== null && (
        <p className="varanda-server-note">
          {t("server.uptime", { duration: measures.duration(uptime) })}
        </p>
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
    </section>
  );
}

type FigureProps = { figure: Figure; shownAs: Server["figuresShownAs"]; history: UsageMoment[] };

function FigureItem({ figure, shownAs, history }: FigureProps) {
  const { kind, name, model, usedPercent, isAlmostFull, amount } = figure;
  const { temperatureInCelsius: temperature, memoryUsedPercent: memory } = figure;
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
  return (
    <div
      className="varanda-figure"
      data-kind={kind}
      data-is-almost-full={isAlmostFull || undefined}
    >
      <dt className="varanda-figure-name">
        {name ?? t(`server.figures.${kind}`)}
        {shownAs === "ring" && almostFullMark}
      </dt>
      <dd className="varanda-figure-value">
        {usedPercent === null ? "–" : measures.percent(usedPercent)}
        {shownAs !== "ring" && almostFullMark}
      </dd>
      {model && <dd className="varanda-figure-model">{model}</dd>}
      <UsageDrawing figure={figure} shownAs={shownAs} history={history} />
      {details.length > 0 && <dd className="varanda-figure-details">{details.join(" · ")}</dd>}
    </div>
  );
}
