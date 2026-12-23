const KEYS = ["name", "bytes"];

/** Sorts files by one of their fields, smallest first. */
export function sortFiles(files, key) {
    if (!KEYS.includes(key)) return null;
    return [...files].sort((a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0));
}
