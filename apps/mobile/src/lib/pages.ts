/** The contract's maximum page size. */
export const MAX_PAGE_SIZE = 100;

interface Page<Item> {
  items: Item[];
  nextCursor: string | null;
}

/** Every item of a list the user keeps few of, such as metrics or plans, page after page. */
export async function loadAllPages<Item>(
  loadPage: (query: { limit: number; cursor?: string }) => Promise<Page<Item>>,
): Promise<Item[]> {
  const items: Item[] = [];
  let cursor: string | null = null;
  do {
    const page: Page<Item> = await loadPage({
      limit: MAX_PAGE_SIZE,
      ...(cursor === null ? {} : { cursor }),
    });
    items.push(...page.items);
    cursor = page.nextCursor;
  } while (cursor !== null);
  return items;
}
