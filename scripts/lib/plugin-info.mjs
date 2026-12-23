/**
 * Where the plugin is and which version it is. The version comes from the manifest, the one
 * place Claude Code reads it from, so the CLI and the manifest cannot disagree.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** The plugin's root directory, wherever Claude Code copied it. */
export const PLUGIN_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

/** Fixed path of the project config, relative to the audited repository's root (D1). */
export const PROJECT_CONFIG_PATH = ".claude/refactor.config.json";

const manifest = () =>
    JSON.parse(readFileSync(join(PLUGIN_ROOT, ".claude-plugin", "plugin.json"), "utf8"));

/**
 * @returns {string} The plugin version, as in `.claude-plugin/plugin.json`.
 */
export const pluginVersion = () => manifest().version;

/**
 * @returns {string} The plugin's name: the prefix Claude Code gives its skills and agents.
 */
export const pluginName = () => manifest().name;
