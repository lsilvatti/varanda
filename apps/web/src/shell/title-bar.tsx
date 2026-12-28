import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Bar, Icon, LinkButton, Title } from "../components/index.ts";

type Props = {
  title: string;
  /** Leave out where the main action already leads back. */
  canGoBack?: boolean;
  /** The main action of the screen, and what there is to say about it. */
  children?: ReactNode;
};

/** For a screen the Page leads to. It takes the place of the search. */
export function TitleBar({ title, canGoBack = false, children }: Props) {
  const { t } = useTranslation();
  return (
    <Bar>
      {canGoBack && (
        <LinkButton to="/" replace variant="quiet" shape="square" aria-label={t("page.back")}>
          <Icon name="back" />
        </LinkButton>
      )}
      <Title
        as="h2"
        className={`mr-auto min-w-0 truncate max-sm:text-lg ${canGoBack ? "" : "pl-4"}`}
      >
        {title}
      </Title>
      {children}
    </Bar>
  );
}
