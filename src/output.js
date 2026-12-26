import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";

export class OutputError extends Error {
  constructor(message) { super(message); this.name = "OutputError"; }
}

function sameFile(a, b) { return a.dev === b.dev && a.ino === b.ino; }
function inside(root, target) {
  const relative = path.relative(root, target);
  return relative === "" || (!relative.startsWith(".." + path.sep) && relative !== ".." && !path.isAbsolute(relative));
}

function checkParents(directory) {
  const parsed = path.parse(directory);
  let current = parsed.root;
  for (const part of directory.slice(parsed.root.length).split(path.sep).filter(Boolean)) {
    current = path.join(current, part);
    const stat = fs.lstatSync(current);
    if (stat.isSymbolicLink() || !stat.isDirectory()) throw new OutputError("Output parent must be an existing directory without symbolic links.");
  }
  return fs.statSync(directory);
}

export function validateOutputPath(filePath, options = {}) {
  if (typeof filePath !== "string" || !filePath || filePath.includes("\0")) throw new OutputError("An explicit output filename is required.");
  // Reject a directory-style suffix before resolve() clears it.
  const separators = path.sep === "\\" ? ["/", "\\"] : ["/"];
  const filename = path.basename(filePath);
  if (!filename || filename === "." || filename === ".." ||
      separators.some(separator => filePath.endsWith(separator))) {
    throw new OutputError("Output must name a file, not a directory path.");
  }
  const target = path.resolve(filePath);
  const parent = path.dirname(target);
  try {
    checkParents(parent);
    try { fs.lstatSync(target); throw new OutputError("Output already exists. Choose a new filename; files are never overwritten."); }
    catch (error) { if (error.code !== "ENOENT") throw error; }
    for (const root of options.forbiddenRoots || []) {
      if (inside(fs.realpathSync(root), fs.realpathSync(parent)) || inside(fs.realpathSync(root), target)) {
        throw new OutputError("Output must be outside the scanned repository.");
      }
    }
    return target;
  } catch (error) {
    if (error instanceof OutputError) throw error;
    throw new OutputError("Output directory is unavailable. Create an existing directory without symbolic links and try again.");
  }
}

export function validateOutputSize(content) {
  const text = String(content);
  if (Buffer.byteLength(text, "utf8") > 64 * 1024 * 1024) throw new OutputError("Output exceeds the 64 MiB artifact limit.");
  return text;
}

/** Publish a complete artifact without overwriting anything or following output links. */
export function writeOutput(filePath, content, options = {}) {
  const target = validateOutputPath(filePath, options);
  const parent = path.dirname(target);
  const text = validateOutputSize(content);
  const initialParent = checkParents(parent);
  const temporary = path.join(parent, ".veyrost-" + randomBytes(12).toString("hex") + ".tmp");
  let descriptor = null;
  let ownedTemporary = null;
  const stillOwned = () => {
    if (!ownedTemporary || !sameFile(initialParent, checkParents(parent))) return false;
    const current = fs.lstatSync(temporary);
    return current.isFile() && !current.isSymbolicLink() && sameFile(ownedTemporary, current);
  };
  try {
    descriptor = fs.openSync(temporary, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | (fs.constants.O_NOFOLLOW || 0), 0o600);
    const stat = fs.fstatSync(descriptor);
    if (!stat.isFile()) throw new OutputError("Output staging file is not a regular file.");
    ownedTemporary = stat;
    if (!stillOwned()) throw new OutputError("Output staging file or directory changed during the write.");
    fs.writeFileSync(descriptor, text, "utf8");
    fs.fsyncSync(descriptor);
    if (!stillOwned()) throw new OutputError("Output staging file or directory changed during the write.");
    // link is atomic and fails if target exists, including a dangling symbolic link.
    fs.linkSync(temporary, target);
    return target;
  } catch (error) {
    if (error instanceof OutputError) throw error;
    if (error.code === "EEXIST" && descriptor === null) throw new OutputError("Could not reserve a new output staging file. No existing file was modified.");
    if (error.code === "EEXIST") throw new OutputError("Output already exists. Choose a new filename; files are never overwritten.");
    throw new OutputError("Could not publish output safely. Use an existing local directory that supports hard links.");
  } finally {
    // Keep the descriptor open while checking ownership, so its inode cannot be recycled.
    try {
      if (stillOwned()) fs.unlinkSync(temporary);
    } catch { /* Never intentionally remove an unowned or replaced staging entry. */ }
    finally {
      if (descriptor !== null) {
        try { fs.closeSync(descriptor); } catch { /* The publication outcome is already determined. */ }
      }
    }
  }
}

export function outputExtension(format) {
  return ({ json:".json", markdown:".md", md:".md", html:".html", svg:".svg", text:".txt", terminal:".txt", badge:".svg" })[format] || ".txt";
}
