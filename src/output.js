import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";

export class OutputError extends Error {
  constructor(message) { super(message); this.name = "OutputError"; }
}

function outputStorageDiagnostic(code) {
  if (code === "EMFILE" || code === "ENFILE") return "The operating system has no available file handles for output. Close unused applications or files and retry.";
  if (code === "ELOOP") return "Output path contains a symbolic-link loop. Choose an existing directory without symbolic links.";
  if (code === "ENAMETOOLONG") return "Output path is too long for the operating system. Use a shorter directory or filename.";
  if (code === "EFBIG") return "Output exceeds the destination file size limit. Choose another existing local directory with a sufficient file size limit.";
  if (code === "ESTALE") return "Output filesystem reported a stale file handle. Restore access to the intended output directory or choose another existing local directory.";
  if (code === "EIO") return "Output storage reported an I/O error. Check storage health or choose another existing local directory.";
  if (code === "ETIMEDOUT") return "Output filesystem did not respond in time. Check the intended destination or choose another existing local directory.";
  if (code === "ENOTCONN") return "Output filesystem is disconnected. Restore access to the intended destination or choose another existing local directory.";
  if (code === "EROFS") return "Output filesystem is read-only. Choose a writable existing local directory.";
  if (code === "ENOSPC" || code === "EDQUOT") return "Output storage is full or its quota is exhausted. Free space or choose another existing local directory.";
  return null;
}

function outputPathError(error) {
  if (error instanceof OutputError) return error;
  if (error?.code === "EACCES" || error?.code === "EPERM") return new OutputError("Output path access was denied. Choose a writable existing local directory.");
  const storage = outputStorageDiagnostic(error?.code);
  if (storage) return new OutputError(storage);
  return new OutputError("Output directory is unavailable. Create an existing directory without symbolic links and try again.");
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

// A failed parent recheck is not evidence that the filesystem lacks hard links.
function recheckWriteParent(directory) {
  try { return checkParents(directory); }
  catch (error) {
    if (error?.code === "ENOENT" || error?.code === "ENOTDIR") {
      throw new OutputError("Output directory became unavailable during the write. Choose an existing local directory and try again.");
    }
    throw outputPathError(error);
  }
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
    try {
      const existing = fs.lstatSync(target);
      if (existing.isDirectory()) throw new OutputError("Output is an existing directory. Choose a new filename in an allowed output directory.");
      throw new OutputError("Output already exists. Choose a new filename; files are never overwritten.");
    }
    catch (error) { if (error.code !== "ENOENT") throw error; }
    for (const root of options.forbiddenRoots || []) {
      if (inside(fs.realpathSync(root), fs.realpathSync(parent)) || inside(fs.realpathSync(root), target)) {
        throw new OutputError("Output must be outside the scanned repository.");
      }
    }
    return target;
  } catch (error) {
    throw outputPathError(error);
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
  let initialParent;
  try { initialParent = checkParents(parent); }
  catch (error) { throw outputPathError(error); }
  const temporary = path.join(parent, ".veyrost-" + randomBytes(12).toString("hex") + ".tmp");
  let descriptor = null;
  let temporaryCreated = false;
  let phase = "reserve";
  try {
    descriptor = fs.openSync(temporary, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | (fs.constants.O_NOFOLLOW || 0), 0o600);
    temporaryCreated = true;
    phase = "verify";
    const stat = fs.fstatSync(descriptor);
    if (!stat.isFile() || !sameFile(initialParent, recheckWriteParent(parent))) throw new OutputError("Output directory changed during the write.");
    phase = "write";
    fs.writeFileSync(descriptor, text, "utf8");
    phase = "sync";
    fs.fsyncSync(descriptor);
    // A close can report delayed write failure after releasing the descriptor.
    // Never retry a descriptor number that may already have been reused.
    const completedDescriptor = descriptor;
    descriptor = null;
    phase = "close";
    fs.closeSync(completedDescriptor);
    phase = "verify";
    if (!sameFile(initialParent, recheckWriteParent(parent))) throw new OutputError("Output directory changed during the write.");
    // link is atomic and fails if target exists, including a dangling symbolic link.
    phase = "publish";
    fs.linkSync(temporary, target);
    return target;
  } catch (error) {
    if (error instanceof OutputError) throw error;
    if (error?.code === "EEXIST" && phase === "publish") {
      throw new OutputError("Output already exists. Choose a new filename; files are never overwritten.");
    }
    if (error?.code === "ENOENT" || error?.code === "ENOTDIR") {
      throw new OutputError("An output path became unavailable during the write. Check the destination directory and try again.");
    }
    if (error?.code === "EACCES" || error?.code === "EPERM") throw new OutputError("Output path access was denied. Choose a writable existing local directory.");
    const storage = outputStorageDiagnostic(error?.code);
    if (storage) throw new OutputError(storage);
    // Only the publication step actually attempts a hard link. Earlier
    // failures do not establish whether the destination supports them.
    if (phase === "reserve") throw new OutputError("Could not reserve a temporary output file. Choose another existing local directory or try again.");
    if (phase === "verify") throw new OutputError("Could not verify the temporary output file or directory. Check the destination and try again.");
    if (phase === "write") throw new OutputError("Could not write temporary output. Check the destination directory and storage.");
    if (phase === "sync") throw new OutputError("Could not synchronize temporary output to storage. Check the destination directory and storage.");
    if (phase === "close") throw new OutputError("Could not close temporary output safely. Check the destination directory and storage.");
    throw new OutputError("Could not publish output safely. Use an existing local directory that supports hard links.");
  } finally {
    if (descriptor !== null) {
      try { fs.closeSync(descriptor); } catch { /* Preserve the original write diagnostic. */ }
    }
    try {
      // An exclusive open that failed did not establish ownership of the
      // existing temporary path. Never unlink it on that failure.
      if (temporaryCreated && sameFile(initialParent, checkParents(parent))) fs.unlinkSync(temporary);
    } catch { /* Do not follow a replaced parent during cleanup. */ }
  }
}

export function outputExtension(format) {
  return ({ json:".json", markdown:".md", md:".md", html:".html", svg:".svg", text:".txt", terminal:".txt", badge:".svg" })[format] || ".txt";
}
