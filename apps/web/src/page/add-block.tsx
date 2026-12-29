import type { Block } from "@varanda/contract";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Icon } from "../components/index.ts";

type Props = { onAdd: (kind: Block["kind"]) => void };

/** The kinds appear in place of the button, so that nothing else moves. */
export function AddBlock({ onAdd }: Props) {
  const { t } = useTranslation();
  const [isChoosing, setIsChoosing] = useState(false);

  if (!isChoosing) {
    return (
      <div className="varanda-add">
        <Button onClick={() => setIsChoosing(true)}>
          <Icon name="add" />
          {t("block.add")}
        </Button>
      </div>
    );
  }
  return (
    <fieldset
      aria-label={t("block.add")}
      className="varanda-add"
      onKeyDown={({ key }) => key === "Escape" && setIsChoosing(false)}
      onBlur={({ currentTarget, relatedTarget }) =>
        !currentTarget.contains(relatedTarget) && setIsChoosing(false)
      }
    >
      {(["group", "server"] as const).map((kind, index) => (
        <Button
          key={kind}
          // The button that had the focus is gone.
          ref={index === 0 ? focus : undefined}
          onClick={() => {
            setIsChoosing(false);
            onAdd(kind);
          }}
        >
          {t(`block.kinds.${kind}`)}
        </Button>
      ))}
    </fieldset>
  );
}

const focus = (element: HTMLElement | null) => element?.focus();
