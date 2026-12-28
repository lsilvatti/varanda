import type { Page } from "@varanda/contract";

export type PageChange = (page: Page) => Page;

export interface PageStore {
  read(): Promise<Page>;
  /**
   * Applies a change to the current Page, saves the result and returns it. Must be atomic: no
   * other update may happen in between, and nothing is saved when the change throws.
   */
  update(change: PageChange): Promise<Page>;
}
