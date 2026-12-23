import { renderFileList } from "../../web/src/list.mjs";

/** A plain-text description of files, one page per paragraph. */
export function describeFiles(files) {
    return renderFileList(files).join("\n\n");
}
