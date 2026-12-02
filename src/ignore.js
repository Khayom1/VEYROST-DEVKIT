import path from "node:path";
function escapeRegex(value) {
  return value.replace(/[.*+?^$()|[\]\\{}]/g, "\\$&");
}
function patternToRegex(pattern) {
  const normalized = pattern.replace(/\\/g, "/").replace(/^\//, "");
  const directoryOnly = normalized.endsWith("/");
  const value = directoryOnly ? normalized.slice(0, -1) : normalized;
  let source = "";
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];
    if (char === "*" && value[i + 1] === "*") {
      source += ".*"; i += 1;
    } else if (char === "*") source += "[^/]*";
    else if (char === "?") source += "[^/]";
    else source += escapeRegex(char);
  }
  if (directoryOnly) {
    // Match the directory entry itself so the walker can prune it before
    // enumerating its contents, as well as every descendant of that entry.
    if (!value.includes("/")) source = "(?:^|/)" + source + "(?:/.*)?$";
    else source = "^" + source + "(?:/.*)?$";
  } else if (!value.includes("/")) source = "(?:^|/)" + source + "(?:$|/)";
  else source = "^" + source + "(?:$|/)";
  return new RegExp(source);
}
export function parseIgnorePatterns(text = "") {
  return String(text).split(/\r?\n/).map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => ({ negate: line.startsWith("!"), raw: line.replace(/^!/, ""), regex: patternToRegex(line.replace(/^!/, "")) }));
}
export function isIgnored(relativePath, patterns = []) {
  const candidate = relativePath.split(path.sep).join("/");
  let ignored = false;
  for (const item of patterns) if (item.regex.test(candidate)) ignored = !item.negate;
  return ignored;
}
