import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { renderMarkdown } from "../src/markdown-report.js";

const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const fixture = { tool: "VEYROST-DEVKIT", summary: {score: 88, grade: "B", filesScanned: 1, checksPassed: 1, checksTotal: 1, findings: 0}, checks: [], findings: [] };

test("Markdown carries UTC capture time and the report's actual tool version", (t) => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "veyrost-markdown-provenance-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  fs.writeFileSync(path.join(cwd, "README.md"), "# Ordinary local example\n");
  const run = (...args) => {
    const result = spawnSync(process.execPath, [scanner, ...args], { cwd, encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  const version = run("--version").trim();
  const markdown = run(".", "--format", "markdown");
  assert.ok(markdown.includes("Tool version: " + version + "\n"));
  assert.match(markdown, /Captured \(UTC\): \d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z/);
  assert.match(renderMarkdown({...fixture, generatedAt: "2026-12-28T10:00:00Z", version: "0.1.2"}), /Captured \(UTC\): 2026-12-28T10:00:00\.000Z\n\nTool version: 0\.1\.2/);
});

test("missing or invalid provenance is not silently replaced with current metadata", () => {
  for (const generatedAt of [undefined, "2026-02-30T10:00:00Z", "2026-12-28", "unparseable"]) {
    assert.match(renderMarkdown({...fixture, generatedAt}), /Captured \(UTC\): not available\n\nTool version: not available/);
  }
  const escaped = renderMarkdown({...fixture, version: "<tag>|[example]"});
  assert.ok(escaped.includes("Tool version: &lt;tag&gt;\\|\\[example\\]"));
});
