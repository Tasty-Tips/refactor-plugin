const UNITS = ["B", "kB", "MB", "GB"];

/** 1536 -> "1.5 kB" */
export function formatBytes(bytes) {
    let value = bytes;
    let unit = 0;
    while (value >= 1024 && unit < UNITS.length - 1) {
        value /= 1024;
        unit += 1;
    }
    return `${Number(value.toFixed(1))} ${UNITS[unit]}`;
}

/** 2020-03-07 -> "07.03.20" (the format of the old invoice screen) */
export function formatLegacyDate(date) {
    const [year, month, day] = date.split("-");
    return `${day}.${month}.${year.slice(2)}`;
}
