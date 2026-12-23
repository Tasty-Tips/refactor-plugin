import { formatBytes } from "../../core/src/index.mjs";
import { slugify } from "../../text/src/index.mjs";
import { clampPageSize } from "./paging.mjs";

/** Splits a list into pages of `size` items. */
export function chunk(items, size) {
    const pages = [];
    for (let index = 0; index < items.length; index += size) {
        pages.push(items.slice(index, index + size));
    }
    return pages;
}

/** Renders files as pages of "name (size)" lines. */
export function renderFileList(files, pageSize = 2) {
    return chunk(files, clampPageSize(pageSize)).map((page) => page.map((file) => `${file.name} (${formatBytes(file.bytes)})`).join("\n"));
}

/** The in-page anchor of each file, in order. */
export function renderAnchors(files) {
    return files.map((file) => `#${slugify(file.name)}`);
}
