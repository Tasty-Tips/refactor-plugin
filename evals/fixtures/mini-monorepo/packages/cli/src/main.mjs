#!/usr/bin/env node
import { readFileSync } from "node:fs";

import { mimeOf } from "../../core/src/index.mjs";
import { parseArgs } from "./args.mjs";
import { exportInBatches } from "./batch.mjs";
import { readOptions } from "./options.mjs";

const args = parseArgs(process.argv.slice(2));
const options = readOptions(readFileSync(args.optionsFile, "utf8"));
const rows = JSON.parse(readFileSync(args.input, "utf8"));
const format = args.format ?? options.format;
const documents = await exportInBatches(rows, format, args.batchSize ?? options.batchSize);
process.stdout.write(`${mimeOf(format)}\n${documents.join("\n\n")}\n`);
