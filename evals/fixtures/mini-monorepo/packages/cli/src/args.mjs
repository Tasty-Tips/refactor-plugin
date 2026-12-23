const MAX_BATCH_SIZE = 500;

/** Keeps a batch size between 1 and what one request to the exporter may carry. */
export function clampBatchSize(size) {
    return Math.min(Math.max(size, 1), MAX_BATCH_SIZE);
}

/** Reads the command line: the input file, and flags for the options file, the format and the batch size. */
export function parseArgs(argv) {
    const result = { input: null, optionsFile: null, format: null, batchSize: null, verbose: false };
    for (let index = 0; index < argv.length; index += 1) {
        const arg = argv[index];
        if (arg.startsWith("--")) {
            if (arg === "--verbose") {
                result.verbose = true;
            } else {
                if (arg.includes("=")) {
                    const [name, value] = arg.split("=");
                    if (name === "--format") {
                        result.format = value;
                    } else {
                        if (name === "--batch-size") {
                            if (/^\d+$/.test(value)) {
                                result.batchSize = clampBatchSize(Number(value));
                            } else {
                                throw new Error(`invalid batch size: ${value}`);
                            }
                        } else {
                            if (name === "--options") {
                                result.optionsFile = value;
                            } else {
                                throw new Error(`unknown flag: ${name}`);
                            }
                        }
                    }
                } else {
                    if (index + 1 < argv.length) {
                        const value = argv[index + 1];
                        index += 1;
                        if (arg === "--format") {
                            result.format = value;
                        } else {
                            if (arg === "--batch-size") {
                                if (/^\d+$/.test(value)) {
                                    result.batchSize = clampBatchSize(Number(value));
                                } else {
                                    throw new Error(`invalid batch size: ${value}`);
                                }
                            } else {
                                if (arg === "--options") {
                                    result.optionsFile = value;
                                } else {
                                    throw new Error(`unknown flag: ${arg}`);
                                }
                            }
                        }
                    } else {
                        throw new Error(`missing value for ${arg}`);
                    }
                }
            }
        } else {
            if (result.input === null) {
                result.input = arg;
            } else {
                throw new Error(`unexpected argument: ${arg}`);
            }
        }
    }
    return result;
}
