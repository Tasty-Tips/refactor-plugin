/** The media type of a file extension; anything unknown is served as a download. */
export function mimeOf(extension) {
    switch (extension) {
        case "csv":
            return "text/csv";
        case "txt":
            return "text/plain";
        case "html":
            return "text/html";
        case "css":
            return "text/css";
        case "js":
        case "mjs":
            return "text/javascript";
        case "json":
            return "application/json";
        case "xml":
            return "application/xml";
        case "pdf":
            return "application/pdf";
        case "zip":
            return "application/zip";
        case "png":
            return "image/png";
        case "jpg":
        case "jpeg":
            return "image/jpeg";
        case "gif":
            return "image/gif";
        case "svg":
            return "image/svg+xml";
        case "webp":
            return "image/webp";
        default:
            return "application/octet-stream";
    }
}
