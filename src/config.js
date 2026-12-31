import fs from "node:fs";
import path from "node:path";
import {
  DEFAULT_CONFIG_FILE, DEFAULT_LIMITS, HARD_LIMITS, DEFAULT_EXCLUDED_DIRS,
  MAX_CONFIG_BYTES, MAX_POLICY_PATTERNS, MAX_PATTERN_LENGTH
} from "./constants.js";
import { fileStamp, readBoundedText } from "./fs-safe.js";

// Only deliberate, path-free validation messages may reach the CLI.
class ConfigurationError extends Error {}
export function describeConfigError(error) {
  return error instanceof ConfigurationError ?
    error.message : "Configuration is unavailable, invalid or exceeds its safety limits.";
}

const loadedSources = new WeakMap();
export function loadedConfigSource(config) { return loadedSources.get(config) || null; }

export function defaultConfig() {
  return { ...DEFAULT_LIMITS, excludedDirectories: [...DEFAULT_EXCLUDED_DIRS], ignorePatterns: [], failOn: "high" };
}
export function validateConfig(value = {}) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    throw new ConfigurationError("Configuration must be a JSON object.");
  }
  const allowed = new Set([...Object.keys(DEFAULT_LIMITS), "excludedDirectories", "ignorePatterns", "failOn"]);
  for (const key of Object.keys(value)) if (!allowed.has(key)) throw new ConfigurationError("Unsupported configuration option.");
  const config = { ...defaultConfig(), ...value };
  for (const [key, maximum] of Object.entries(HARD_LIMITS)) {
    const minimum = key === "maxDepth" ? 0 : 1;
    if (!Number.isSafeInteger(config[key]) || config[key] < minimum || config[key] > maximum) {
      throw new ConfigurationError(key + " must be an integer between " + minimum + " and " + maximum + ".");
    }
  }
  for (const key of ["excludedDirectories", "ignorePatterns"]) {
    if (!Array.isArray(config[key]) || config[key].length > MAX_POLICY_PATTERNS ||
        config[key].some((item) => typeof item !== "string" || !item.trim() ||
          item.length > MAX_PATTERN_LENGTH || /[\x00-\x1f\x7f]/.test(item))) {
      throw new ConfigurationError(key + " must contain at most " + MAX_POLICY_PATTERNS + " bounded, nonempty single-line strings.");
    }
    config[key] = [...config[key]];
  }
  if (config.excludedDirectories.some((item) => /[\\/:]/.test(item) || item === "." || item === "..")) {
    throw new ConfigurationError("excludedDirectories must contain directory names, not paths.");
  }
  if (!["critical", "high", "medium", "low", "none"].includes(config.failOn)) {
    throw new ConfigurationError("failOn must be critical, high, medium, low, or none.");
  }
  if (loadedSources.has(value)) loadedSources.set(config, loadedSources.get(value));
  return config;
}
export function loadConfig(root, explicitPath = null) {
  const selected = explicitPath ? path.resolve(root, explicitPath) : path.join(root, DEFAULT_CONFIG_FILE);
  let observed;
  try { observed = fileStamp(fs.lstatSync(selected)); }
  catch (error) {
    if (!explicitPath && error.code === "ENOENT") return defaultConfig();
    if (explicitPath && error.code === "ENOENT") {
      throw new ConfigurationError("Configuration file is unavailable. Relative --config paths are resolved from the target directory; use an absolute path for a file elsewhere.");
    }
    switch (error.code) {
      case "ENOTDIR":
        throw new ConfigurationError("A component of the configuration path is not a directory. Check the path.");
      case "ENAMETOOLONG":
        throw new ConfigurationError("Configuration path is too long for the operating system. Use a shorter path.");
      case "EACCES":
      case "EPERM":
        throw new ConfigurationError("Configuration file access was denied. Check that you have permission to read it.");
      case "ELOOP":
        throw new ConfigurationError("Configuration path contains a symbolic-link loop. Choose a path without a loop.");
      case "EMFILE":
      case "ENFILE":
        throw new ConfigurationError("The operating system has no available file handles for the configuration file. Close unused applications or files and retry.");
      case "EIO":
        throw new ConfigurationError("Configuration storage reported an I/O error. Restore access to the intended file before retrying.");
      case "ESTALE":
        throw new ConfigurationError("Configuration storage reported a stale file handle. Restore access to the intended file before retrying.");
      case "ETIMEDOUT":
        throw new ConfigurationError("Configuration storage did not respond in time. Restore access to the intended file before retrying.");
      case "ENOTCONN":
        throw new ConfigurationError("Configuration storage is disconnected. Restore access to the intended file before retrying.");
      default:
        throw new ConfigurationError("Configuration file is unavailable.");
    }
  }
  // An explicit external configuration is operator-selected, but remains bounded
  // and cannot be a symlink. Repository-default configuration stays under root.
  const readRoot = explicitPath ? path.dirname(selected) : root;
  const relative = explicitPath ? path.basename(selected) : DEFAULT_CONFIG_FILE;
  const result = readBoundedText(readRoot, relative, { maxBytes: MAX_CONFIG_BYTES, remainingBytes: MAX_CONFIG_BYTES, expected: observed });
  if (!result.ok) {
    if (result.code === "MAX_FILE_BYTES" || result.code === "MAX_TOTAL_BYTES") throw new ConfigurationError("Configuration exceeds the 65536-byte limit.");
    if (result.code === "INVALID_UTF8") throw new ConfigurationError("Configuration is not valid UTF-8. Save it as UTF-8 JSON text.");
    if (result.code === "BINARY_FILE") throw new ConfigurationError("Configuration contains a NUL byte. Save it as UTF-8 JSON text.");
    if (result.code === "SYMLINK") throw new ConfigurationError(explicitPath ?
      "Configuration must be a regular file, not a symbolic link." :
      "Configuration must be a regular file inside the target repository, not a symbolic link.");
    if (result.code === "NOT_REGULAR_FILE") throw new ConfigurationError("Configuration must be a regular file, not a directory or special file.");
    if (result.code === "MISSING") throw new ConfigurationError("Configuration disappeared before it could be read. Restore the file before retrying.");
    if (result.code === "FILE_CHANGED") throw new ConfigurationError("Configuration changed while it was being read. Stop editing the file before retrying.");
    throw new ConfigurationError(explicitPath ? "Configuration must be a readable UTF-8 regular file." :
      "Configuration must be a readable UTF-8 regular file inside the target repository.");
  }
  let parsed;
  try { parsed = JSON.parse(result.text); }
  catch { throw new ConfigurationError("Configuration is not valid JSON."); }
  const config = validateConfig(parsed);
  let sourceRoot;
  try { sourceRoot = fs.realpathSync(readRoot); }
  catch {
    throw new ConfigurationError("Configuration directory became unavailable after reading. Restore access before retrying.");
  }
  loadedSources.set(config, Object.freeze({ ...result, path: path.resolve(sourceRoot, relative) }));
  return config;
}
