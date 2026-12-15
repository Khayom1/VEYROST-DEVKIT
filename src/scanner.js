import fs from "node:fs";
import path from "node:path";
import {
  DEFAULT_EXCLUDED_DIRS, TEXT_EXTENSIONS, MAX_CONFIG_BYTES
} from "./constants.js";
import { validateConfig, loadedConfigSource } from "./config.js";
import { parseIgnorePatterns, isIgnored } from "./ignore.js";
import { inspectSafePath, readBoundedText, sameStamp } from "./fs-safe.js";
import { createCoverage, addCoverageIssue, policyFingerprint, isPortablePath } from "./coverage.js";
import { scanSecretText } from "./rules/secrets.js";

const textTypes = new Set(TEXT_EXTENSIONS);
export function isSelectedText(file) {
  const name = file.split("/").pop();
  return name === ".gitignore" || /^\.env(?:\..*)?$/i.test(name) ||
    /^(?:readme|licen[cs]e)(?:\.|$)/i.test(name) ||
    textTypes.has(path.extname(name).slice(1).toLowerCase());
}

function compileIgnore(text, configured, coverage) {
  if (typeof text !== "string" || Buffer.byteLength(text) > MAX_CONFIG_BYTES) {
    addCoverageIssue(coverage, "INVALID_IGNORE_FILE", ".gitignore");
    return [];
  }
  try { return parseIgnorePatterns([text, ...configured].join("\n")); }
  catch { addCoverageIssue(coverage, "INVALID_IGNORE_FILE", ".gitignore"); return []; }
}

function collect(root, config, suppliedIgnore) {
  const coverage = createCoverage(config);
  const files = [];
  const records = new Map();
  const cache = new Map();
  const directories = new Map();
  const excluded = new Set([...DEFAULT_EXCLUDED_DIRS, ...config.excludedDirectories]);
  const rootState = inspectSafePath(root, ".");
  const absolute = rootState.ok ? rootState.root : path.resolve(root);
  const rootPolicy = rootState.ok ? { rootPath: absolute, rootStamp: rootState.rootStamp } : {};
  let stopped = false;
  const issue = (code, file) => addCoverageIssue(coverage, code, file);
  const admit = (file, state) => {
    if (records.has(file)) return true;
    if (files.length >= config.maxFiles) { issue("MAX_FILES", file); stopped = true; return false; }
    files.push(file);
    records.set(file, state.stamp);
    coverage.counts.filesDiscovered += 1;
    if (!isSelectedText(file)) coverage.counts.unsupportedFiles += 1;
    return true;
  };
  const read = (file, maximum = config.maxFileBytes) => {
    if (cache.has(file)) return cache.get(file).text || "";
    if (!records.has(file) || !isSelectedText(file)) return "";
    const maxBytes = Math.min(maximum, config.maxFileBytes);
    const remainingBytes = Math.max(0, config.maxTotalBytes - coverage.counts.bytesRead);
    const loaded = loadedConfigSource(config);
    let result;
    if (loaded && loaded.path === path.resolve(absolute, file)) {
      const current = inspectSafePath(absolute, file, rootPolicy);
      const code = !current.ok || !sameStamp(loaded.stamp, records.get(file)) || !sameStamp(loaded.stamp, current.stamp) ?
        "FILE_CHANGED" : loaded.bytesRead > maxBytes ? "MAX_FILE_BYTES" : loaded.bytesRead > remainingBytes ? "MAX_TOTAL_BYTES" : null;
      result = code ? { ok: false, code, bytesRead: 0, completed: false } : loaded;
    } else {
      result = readBoundedText(absolute, file, { ...rootPolicy, expected: records.get(file), maxBytes, remainingBytes });
    }
    cache.set(file, result);
    coverage.counts.bytesRead += result.bytesRead;
    if (result.completed) coverage.counts.filesRead += 1;
    if (!result.ok) {
      coverage.counts.failedReads += 1;
      if (result.code === "BINARY_FILE") coverage.counts.binaryFiles += 1;
      issue(["MISSING", "SYMLINK"].includes(result.code) ? "FILE_CHANGED" : result.code, file);
    }
    return result.ok ? result.text : "";
  };
  if (!rootState.ok || !rootState.stat.isDirectory()) {
    issue("ROOT_ERROR", ".");
    return { root: absolute, rootPolicy, files, records, cache, directories, coverage, read };
  }
  let gitignore = suppliedIgnore;
  if (gitignore === undefined) {
    const policy = inspectSafePath(absolute, ".gitignore", rootPolicy);
    if (policy.ok && policy.stat.isFile()) {
      admit(".gitignore", policy);
      gitignore = read(".gitignore", MAX_CONFIG_BYTES);
    } else {
      gitignore = "";
      if (!policy.ok && !["MISSING", "SYMLINK"].includes(policy.code)) issue(policy.code, ".gitignore");
      else if (policy.ok && !policy.stat.isFile()) issue("NOT_REGULAR_FILE", ".gitignore");
    }
  }
  const patterns = compileIgnore(gitignore, config.ignorePatterns, coverage);
  coverage.policyFingerprint = policyFingerprint(config, patterns.map(({ negate, raw }) => ({ negate, raw })));
  const ignoreBudget = { steps: 0 };

  function visit(relative, depth) {
    if (stopped) return;
    if (depth > config.maxDepth) { issue("MAX_DEPTH", relative); return; }
    if (coverage.counts.directoriesVisited >= config.maxDirectories) { issue("MAX_DIRECTORIES", relative); stopped = true; return; }
    const before = inspectSafePath(absolute, relative || ".", rootPolicy);
    if (!before.ok || !before.stat.isDirectory()) { issue("DIRECTORY_CHANGED", relative || "."); return; }
    let directory;
    try {
      directory = fs.opendirSync(before.path, { bufferSize: 32 });
      coverage.counts.directoriesVisited += 1;
      const opened = inspectSafePath(absolute, relative || ".", rootPolicy);
      if (!opened.ok || !sameStamp(before.stamp, opened.stamp)) {
        issue("DIRECTORY_CHANGED", relative || ".");
        return;
      }
      directories.set(relative || ".", before.stamp);
      while (!stopped) {
        const entry = directory.readSync();
        if (!entry) break;
        const file = relative ? relative + "/" + entry.name : entry.name;
        if (coverage.counts.entriesVisited >= config.maxEntries) { issue("MAX_ENTRIES", relative || "."); stopped = true; break; }
        coverage.counts.entriesVisited += 1;
        if (!isPortablePath(file)) { issue("UNSUPPORTED_PATH", "."); continue; }
        if (entry.isSymbolicLink()) { coverage.counts.symlinksSkipped += 1; continue; }
        if (entry.isDirectory() && excluded.has(entry.name)) { coverage.counts.excludedEntries += 1; continue; }
        // The root ignore file is admitted once as policy input, even if it ignores itself.
        if (file !== ".gitignore" || suppliedIgnore !== undefined) {
          let skip;
          try { skip = isIgnored(file, patterns, ignoreBudget); }
          catch (error) { issue(error.code === "MAX_IGNORE_STEPS" ? error.code : "INVALID_IGNORE_FILE", file); stopped = true; break; }
          if (skip) { coverage.counts.excludedEntries += 1; continue; }
        }
        const state = inspectSafePath(absolute, file, rootPolicy);
        if (!state.ok) { issue("FILE_CHANGED", file); continue; }
        if (entry.isDirectory()) {
          if (!state.stat.isDirectory()) issue("DIRECTORY_CHANGED", file);
          else visit(file, depth + 1);
        } else if (entry.isFile()) {
          if (!state.stat.isFile()) issue("FILE_CHANGED", file);
          else admit(file, state);
        } else {
          // Devices, sockets and FIFOs are outside the regular-file scope.
          coverage.counts.excludedEntries += 1;
        }
      }
    } catch { issue("DIRECTORY_READ_ERROR", relative || "."); }
    finally {
      if (directory) {
        try { directory.closeSync(); } catch { issue("DIRECTORY_READ_ERROR", relative || "."); }
      }
    }
    const after = inspectSafePath(absolute, relative || ".", rootPolicy);
    if (!after.ok || !sameStamp(before.stamp, after.stamp)) issue("DIRECTORY_CHANGED", relative || ".");
  }
  visit("", 0);
  files.sort();
  return { root: absolute, rootPolicy, files, records, cache, directories, coverage, read };
}

export function walkFiles(root, options = {}) {
  const { gitignore = "", ...settings } = options;
  const scan = collect(root, validateConfig(settings), gitignore);
  Object.defineProperty(scan.files, "coverage", { value: scan.coverage, enumerable: false });
  return scan.files;
}
export function inspectRepository(root, options = {}) {
  const config = validateConfig(options);
  const state = collect(root, config);
  const { files, coverage, read } = state;
  const secretFindings = [];
  const budget = { remaining: config.maxFindings, exceeded: false };
  for (const file of files) {
    if (!isSelectedText(file)) continue;
    const content = read(file);
    if (!state.cache.get(file)?.ok || budget.exceeded) continue;
    secretFindings.push(scanSecretText(file, content, {
      budget, onLimit: () => addCoverageIssue(coverage, "MAX_FINDINGS", file)
    }));
  }
  let packageJson = null;
  if (state.cache.get("package.json")?.ok) {
    try {
      const parsed = JSON.parse(read("package.json"));
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
      packageJson = parsed;
    } catch { addCoverageIssue(coverage, "INVALID_PACKAGE_JSON", "package.json"); }
  }
  for (const [directory, stamp] of state.directories) {
    const current = inspectSafePath(state.root, directory, state.rootPolicy);
    if (!current.ok || !sameStamp(stamp, current.stamp)) addCoverageIssue(coverage, "DIRECTORY_CHANGED", directory);
  }
  for (const [file, result] of state.cache) {
    if (!result.ok) continue;
    const current = inspectSafePath(state.root, file, state.rootPolicy);
    if (!current.ok || !sameStamp(result.stamp, current.stamp)) addCoverageIssue(coverage, "FILE_CHANGED", file);
  }
  const set = new Set(files);
  const exists = (file) => set.has(file);
  const types = { SECRET001: "private-key", SECRET002: "token-like", SECRET003: "aws-access-key" };
  const flattened = secretFindings.flat();
  coverage.counts.findings = flattened.length;
  return {
    root: state.root, files, fileCount: files.length, coverage,
    readText: (file) => state.cache.get(file)?.ok ? state.cache.get(file).text : "",
    hasReadme: exists("README.md") || exists("readme.md"),
    hasLicense: files.some((file) => /^licen[cs]e(?:\.|$)/i.test(file.split("/").pop())),
    hasGitignore: exists(".gitignore"), hasPackageJson: Boolean(packageJson), packageJson,
    hasTests: files.some((file) => /(^|\/)(test|tests|__tests__)(\/|$)|\.(test|spec)\./i.test(file)),
    hasCi: files.some((file) => file.startsWith(".github/workflows/")),
    hasContributing: exists("CONTRIBUTING.md"),
    hasSecurityPolicy: exists("SECURITY.md") || exists(".github/SECURITY.md"),
    hasChangelog: exists("CHANGELOG.md") || exists("changelog.md"),
    secretFindings,
    secrets: flattened.map((finding) => ({ type: types[finding.ruleId], file: finding.location.file, line: finding.location.line, fingerprint: finding.fingerprint }))
  };
}
