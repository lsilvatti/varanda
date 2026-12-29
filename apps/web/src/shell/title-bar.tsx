import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Bar, Icon, LinkButton, Title } from "../components/index.ts";

type Props = {
  title: string;
  /** Leave out where the main action already leads back. */
  canGoBack?: boolean;
  /** Secondary status and action that stay inline on wide screens and drop to a strip on narrow ones. */
  note?: ReactNode;
  /** Keeps the note mounted for live announcements while hiding its strip until it has text. */
  isNoteEmpty?: boolean;
  /** Tools that sit beside the main actions on wide screens and drop to a row below on narrow ones. */
  tools?: ReactNode;
  /** The main action of the screen, and what there is to say about it. */
  children?: ReactNode;
};

/** For a screen the Page leads to. It takes the place of the search. */
export function TitleBar({
  title,
  canGoBack = false,
  note,
  isNoteEmpty = false,
  tools,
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
      <Title as="h2">{title}</Title>
      {note !== undefined && (
        <div className="varanda-bar-note" data-empty={isNoteEmpty || undefined}>
          {note}
        </div>
      )}
      {tools !== undefined && <div className="varanda-bar-tools">{tools}</div>}
      {children}
    </Bar>
  );
}
