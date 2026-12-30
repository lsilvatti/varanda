import { useTranslation } from "react-i18next";
import { Button, Icon } from "../components/index.ts";
import type { Step } from "../use-history.ts";

type Props = {
  /** Left out while there is nothing to undo. */
  undo: (() => void) | undefined;
  redo: (() => void) | undefined;
  step: Step | undefined;
};

/** Undo and Redo for a draft kept with `useHistory`. Also says aloud each step, by key or button. */
export function HistoryButtons({ undo, redo, step }: Props) {
  const { t } = useTranslation();
  return (
    <>
      <Button
        shape="square"
        variant="quiet"
        aria-label={t("actions.undo")}
        title={t("actions.undo")}
        disabled={!undo}
        onClick={undo}
      >
        <Icon name="undo" />
      </Button>
      <Button
        shape="square"
        variant="quiet"
        aria-label={t("actions.redo")}
        title={t("actions.redo")}
        disabled={!redo}
        onClick={redo}
      >
        <Icon name="redo" />
      </Button>
      {/* Always there, so that what appears in it is read aloud, also when it repeats. */}
      <p role="status" className="sr-only">
        {step && <span key={step.count}>{t(`actions.step.${step.direction}`)}</span>}
      </p>
    </>
  );
}
