// Rows per request for the passport table. Every page of one result set must use
// the same size: Genesys pages by offset (page * size), so mixing sizes would
// repeat or skip rows.
export const PASSPORT_PAGE_SIZE = 50;

/** Pages still to load after `currentPage` (zero-based). */
export const countRemainingPages = (totalRows, currentPage) =>
  Math.max(
    Math.ceil((totalRows || 0) / PASSPORT_PAGE_SIZE) - (currentPage + 1),
    0,
  );
