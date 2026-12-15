import fs from "node:fs";
import path from "node:path";
import { TextDecoder } from "node:util";
import { DEFAULT_LIMITS, HARD_LIMITS } from "./constants.js";

export function fileStamp(stat) {
  return { dev: stat.dev, ino: stat.ino, size: stat.size, mtimeMs: stat.mtimeMs, ctimeMs: stat.ctimeMs, mode: stat.mode };
}
export function sameStamp(a, b) {
  return Boolean(a && b) && ["dev", "ino", "size", "mtimeMs", "ctimeMs", "mode"].every((key) => a[key] === b[key]);
}
export function isWithinRoot(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative === "" || (!path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(".." + path.sep));
}
export function inspectSafePath(root, relativePath, policy = {}) {
  try {
    const realRoot = fs.realpathSync(root);
    const rootStat = fs.lstatSync(realRoot);
    const rootStamp = fileStamp(rootStat);
    if (!rootStat.isDirectory() || policy.rootPath && realRoot !== policy.rootPath ||
        policy.rootStamp && !sameStamp(policy.rootStamp, rootStamp)) return { ok: false, code: "ROOT_ERROR" };
    const candidate = path.resolve(realRoot, relativePath);
    if (!isWithinRoot(realRoot, candidate)) return { ok: false, code: "PATH_OUTSIDE_ROOT" };
    let current = realRoot;
    let stat = fs.lstatSync(realRoot);
    for (const part of path.relative(realRoot, candidate).split(path.sep).filter(Boolean)) {
      current = path.join(current, part);
      stat = fs.lstatSync(current);
      if (stat.isSymbolicLink()) return { ok: false, code: "SYMLINK" };
    }
    const resolved = fs.realpathSync(candidate);
    if (!isWithinRoot(realRoot, resolved)) return { ok: false, code: "PATH_OUTSIDE_ROOT" };
    return { ok: true, root: realRoot, rootStamp, path: candidate, stat, stamp: fileStamp(stat) };
  } catch (error) {
    return { ok: false, code: error.code === "ENOENT" ? "MISSING" : "READ_ERROR" };
  }
}
export function readBoundedText(root, relativePath, options = {}) {
  const maxBytes = options.maxBytes ?? DEFAULT_LIMITS.maxFileBytes;
  const remainingBytes = options.remainingBytes ?? maxBytes;
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 0 || maxBytes > HARD_LIMITS.maxFileBytes ||
      !Number.isSafeInteger(remainingBytes) || remainingBytes < 0 || remainingBytes > HARD_LIMITS.maxTotalBytes) {
    throw new Error("Invalid bounded read budget.");
  }
  let fd;
  let bytesRead = 0;
  let completed = false;
  const fail = (code) => ({ ok: false, code, bytesRead, completed });
  try {
    const initial = inspectSafePath(root, relativePath, options);
    if (!initial.ok) return fail(initial.code);
    if (!initial.stat.isFile()) return fail("NOT_REGULAR_FILE");
    if (options.expected && !sameStamp(options.expected, initial.stamp)) return fail("FILE_CHANGED");
    if (initial.stat.size > maxBytes) return fail("MAX_FILE_BYTES");
    if (initial.stat.size > remainingBytes) return fail("MAX_TOTAL_BYTES");
    const flags = fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0) | (fs.constants.O_NONBLOCK || 0);
    fd = fs.openSync(initial.path, flags);
    const opened = fs.fstatSync(fd);
    if (!opened.isFile()) return fail("NOT_REGULAR_FILE");
    if (!sameStamp(initial.stamp, fileStamp(opened))) return fail("FILE_CHANGED");
    const pinned = { rootPath: initial.root, rootStamp: initial.rootStamp };
    const admitted = inspectSafePath(initial.root, relativePath, pinned);
    if (!admitted.ok || !sameStamp(initial.stamp, admitted.stamp)) return fail("FILE_CHANGED");
    const buffer = Buffer.alloc(opened.size);
    while (bytesRead < buffer.length) {
      const count = fs.readSync(fd, buffer, bytesRead, Math.min(65536, buffer.length - bytesRead), bytesRead);
      if (!count) return fail("FILE_CHANGED");
      bytesRead += count;
    }
    const after = fs.fstatSync(fd);
    const current = inspectSafePath(initial.root, relativePath, pinned);
    if (!sameStamp(initial.stamp, fileStamp(after)) || !current.ok || !sameStamp(initial.stamp, current.stamp)) {
      return fail("FILE_CHANGED");
    }
    completed = true;
    if (buffer.includes(0)) return fail("BINARY_FILE");
    let text;
    try { text = new TextDecoder("utf-8", { fatal: true }).decode(buffer); }
    catch { return fail("INVALID_UTF8"); }
    return { ok: true, text, bytesRead, completed, stamp: initial.stamp };
  } catch { return fail("READ_ERROR"); }
  finally {
    if (fd !== undefined) {
      try { fs.closeSync(fd); } catch { /* The read result is already conservative. */ }
    }
  }
}
export function safeReadText(root, relativePath, fallback = "") {
  const result = readBoundedText(root, relativePath);
  return result.ok ? result.text : fallback;
}
export function safeReadJson(root, relativePath) {
  const text = safeReadText(root, relativePath, null);
  if (text === null) return null;
  try { return JSON.parse(text); } catch { return null; }
}
export function isReadableFile(filePath) {
  try {
    const stat = fs.lstatSync(filePath);
    if (!stat.isFile() || stat.isSymbolicLink()) return false;
    fs.accessSync(filePath, fs.constants.R_OK);
    return true;
  } catch { return false; }
}
