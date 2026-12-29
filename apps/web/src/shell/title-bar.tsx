import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Bar, classes, Icon, LinkButton, Title } from "../components/index.ts";

type Props = {
  title: string;
  /** Leave out where the main action already leads back. */
  canGoBack?: boolean;
  /** Leaves the title out on a phone or tablet, where the actions need its room. */
  isTitleOptional?: boolean;
  /** Secondary status and action that stay inline on wide screens and drop to a strip on narrow ones. */
  note?: ReactNode;
  /** Keeps the note mounted for live announcements while hiding its strip until it has text. */
  isNoteEmpty?: boolean;
  /** The main action of the screen, and what there is to say about it. */
  children?: ReactNode;
};

/** For a screen the Page leads to. It takes the place of the search. */
export function TitleBar({
  title,
  canGoBack = false,
  isTitleOptional = false,
  note,
  isNoteEmpty = false,
  children,
}: Props) {
  const { t } = useTranslation();
  return (
    // A container, so that the actions can take less room in a narrow one.
    <Bar className="@container justify-end">
      {canGoBack && (
        <LinkButton to="/" replace variant="quiet" shape="square" aria-label={t("page.back")}>
          <Icon name="back" />
        </LinkButton>
      )}
      <Title
        as="h2"
        className={classes(
          "mr-auto min-w-0 truncate max-sm:text-lg/tight",
          !canGoBack && "pl-4",
          isTitleOptional && "max-lg:sr-only",
        )}
      >
        {title}
      </Title>
      {note !== undefined && (
        <div className="varanda-bar-note" data-empty={isNoteEmpty || undefined}>
          {note}
        </div>
      )}
      {children}
    </Bar>
  );
}
