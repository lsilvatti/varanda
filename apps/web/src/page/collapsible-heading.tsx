import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { classes, Icon } from "../components/index.ts";

type Props = ComponentProps<"div"> & {
  name: string;
  isCollapsed: boolean;
  onToggle: () => void;
  /** What is wrong inside, said only while that is out of sight. */
  problem: string | undefined;
};

/** The name of a Block that can be collapsed, given as its children, with the button that does it. */
export function CollapsibleHeading(props: Props) {
  const { name, isCollapsed, onToggle, problem, className, children, ...others } = props;
  const { t } = useTranslation();
  return (
    <div {...others} className={classes("varanda-block-heading", className)}>
      {children}
      <button
        type="button"
        className="varanda-collapse"
        aria-expanded={!isCollapsed}
        onClick={onToggle}
      >
        <span className="sr-only">{t("block.contents", { name })}</span>
        {isCollapsed && problem && (
          <>
            {" "}
            <span className="varanda-collapse-problem">{problem}</span>
          </>
        )}
        <Icon name="down" />
      </button>
    </div>
  );
}
