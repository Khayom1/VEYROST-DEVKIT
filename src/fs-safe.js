import fs from "node:fs";
import path from "node:path";

function isWithinRoot(rootPath, candidatePath) {
  const relative = path.relative(rootPath, candidatePath);
  return relative === "" || (
    relative !== ".." &&
    !relative.startsWith(".." + path.sep) &&
    !path.isAbsolute(relative)
  );
}

export function safeReadText(root, relativePath, fallback = "") {
  let descriptor;
  try {
    const rootPath = fs.realpathSync(path.resolve(root));
    const candidatePath = path.resolve(rootPath, relativePath);
    if (!isWithinRoot(rootPath, candidatePath)) return fallback;

    const realPath = fs.realpathSync(candidatePath);
    if (!isWithinRoot(rootPath, realPath)) return fallback;

    const flags = fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0);
    descriptor = fs.openSync(realPath, flags);
    if (!fs.fstatSync(descriptor).isFile()) return fallback;
    return fs.readFileSync(descriptor, "utf8");
  } catch {
    return fallback;
  } finally {
    if (descriptor !== undefined) {
      try { fs.closeSync(descriptor); } catch {}
    }
  }
}

export function safeReadJson(root, relativePath) {
  const text = safeReadText(root, relativePath, "");
  if (!text) return null;
  try { return JSON.parse(text); } catch { return null; }
}

export function isReadableFile(filePath) {
  try { return fs.statSync(filePath).isFile() && fs.accessSync(filePath, fs.constants.R_OK) === undefined; }
  catch { return false; }
}
