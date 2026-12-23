const MAX_PAGE_SIZE = 50;

/** Keeps a page size between 1 and what one screen holds. */
export function clampPageSize(size) {
    return Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
}
