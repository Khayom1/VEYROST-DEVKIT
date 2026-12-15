import path from "node:path";
import { MAX_CONFIG_BYTES, MAX_POLICY_PATTERNS, MAX_PATTERN_LENGTH, MAX_IGNORE_STEPS, MAX_PATH_LENGTH } from "./constants.js";

function policyError(code) {
  const error = new Error(code === "MAX_IGNORE_STEPS" ? "Ignore matching budget exceeded." : "Ignore policy exceeds supported bounds.");
  error.code = code;
  return error;
}
export function parseIgnorePatterns(text = "") {
  if (typeof text !== "string" || Buffer.byteLength(text) > MAX_CONFIG_BYTES * 2) throw policyError("INVALID_IGNORE_FILE");
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith("#"));
  if (lines.length > MAX_POLICY_PATTERNS || lines.some((line) => line.length > MAX_PATTERN_LENGTH || /[\x00-\x1f\x7f]/.test(line))) {
    throw policyError("INVALID_IGNORE_FILE");
  }
  return lines.map((line) => {
    const negate = line.startsWith("!");
    const raw = line.replace(/^!/, "").replace(/\\/g, "/").replace(/^\//, "").replace(/\/$/, "");
    if (!raw) throw policyError("INVALID_IGNORE_FILE");
    const tokens = [];
    for (let index = 0; index < raw.length; index += 1) {
      if (raw[index] === "*" && raw[index + 1] === "*") { tokens.push("**"); index += 1; }
      else tokens.push(raw[index]);
    }
    return { negate, raw, tokens, anchored: raw.includes("/"), literal: !/[*?]/.test(raw) };
  });
}
export function isIgnored(relativePath, patterns = [], sharedBudget = null) {
  const file = relativePath.split(path.sep).join("/");
  if (file.length > MAX_PATH_LENGTH || patterns.length > MAX_POLICY_PATTERNS) throw policyError("INVALID_IGNORE_FILE");
  const budget = sharedBudget || { steps: 0 };
  if (!Number.isSafeInteger(budget.steps) || budget.steps < 0) throw policyError("INVALID_IGNORE_FILE");
  let result = false;
  for (const pattern of patterns) {
    let matched = false;
    if (pattern.literal) {
      budget.steps += file.length + pattern.raw.length;
      matched = pattern.anchored ? file === pattern.raw || file.startsWith(pattern.raw + "/") : file.split("/").includes(pattern.raw);
    } else {
      let states = new Uint8Array(pattern.tokens.length + 1);
      states[0] = 1;
      for (let index = 0; index <= file.length; index += 1) {
        if (!pattern.anchored && (index === 0 || file[index - 1] === "/")) states[0] = 1;
        for (let token = 0; token < pattern.tokens.length; token += 1) {
          if (++budget.steps > MAX_IGNORE_STEPS) throw policyError("MAX_IGNORE_STEPS");
          if (states[token] && (pattern.tokens[token] === "*" || pattern.tokens[token] === "**")) states[token + 1] = 1;
        }
        if (states[pattern.tokens.length] && (index === file.length || file[index] === "/")) { matched = true; break; }
        if (index === file.length) break;
        const next = new Uint8Array(states.length);
        for (let token = 0; token < pattern.tokens.length; token += 1) {
          if (++budget.steps > MAX_IGNORE_STEPS) throw policyError("MAX_IGNORE_STEPS");
          if (!states[token]) continue;
          const char = pattern.tokens[token];
          if (char === "**" || char === "*" && file[index] !== "/") next[token] = 1;
          else if (char === "?" ? file[index] !== "/" : char === file[index]) next[token + 1] = 1;
        }
        states = next;
      }
    }
    if (budget.steps > MAX_IGNORE_STEPS) throw policyError("MAX_IGNORE_STEPS");
    if (matched) result = !pattern.negate;
  }
  return result;
}
