// Rows per request for the passport table. Every page of one result set must use
// the same size: Genesys pages by offset (page * size), so mixing sizes would
// repeat or skip rows.
export const PASSPORT_PAGE_SIZE = 50;
