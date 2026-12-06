

export const PAGE_SIZE = 25;
export const WANTED = 15;
export const MAX_PAGES = 4;

export async function collectPages({
  fetchPage,        
  toItems,          
  offset = 0,
  wanted = WANTED,
  maxPages = MAX_PAGES,
  pageSize = PAGE_SIZE,
}) {
  const items = [];
  let cursor = offset;
  let total = Infinity;
  let pages = 0;

  while (pages < maxPages && items.length < wanted && cursor < total) {
    const { raw, count } = await fetchPage(cursor, pageSize);
    total = count;
    items.push(...toItems(raw));
    cursor += pageSize;
    pages++;
    if (raw.length < pageSize) {
      total = cursor; 
      break;
    }
  }
  return { items, next_offset: cursor, has_more: cursor < total };
}
