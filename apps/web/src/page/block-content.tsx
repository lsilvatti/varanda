import type { ReactNode } from "react";

type Props = {
  /** Undefined for a Block that cannot be collapsed, which needs nothing around its content. */
  isCollapsed: boolean | undefined;
  children: ReactNode;
};

/** What is below the name of a Block. It stays there while collapsed, so that it can slide. */
export const BlockContent = ({ isCollapsed, children }: Props) =>
  isCollapsed === undefined ? (
    children
  ) : (
    <div className="varanda-block-content" inert={isCollapsed}>
      <div>{children}</div>
    </div>
  );
