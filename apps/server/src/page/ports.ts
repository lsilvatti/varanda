import type { Page } from "@varanda/contract";

export type PageChange = (page: Page) => Page;

export interface PageStore {
  read(): Promise<Page>;
  /**
   * Applies a change to the current Page, saves the result and returns it. Must be atomic: no
   * other update may happen in between, and nothing is saved when the change throws.
   * A typed password or key is stored, and from then on only said to be there.
   */
  update(change: PageChange): Promise<Page>;
}
