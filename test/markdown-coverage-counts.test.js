import test from "node:test";
import assert from "node:assert/strict";
import { renderMarkdown } from "../src/markdown-report.js";

const report = {
  tool: "VEYROST-DEVKIT",
  summary: { score: 80, grade: "B", filesScanned: 1500, checksPassed: 1, checksTotal: 2, findings: 0 },
  checks: [],
  findings: []
};

test("Markdown coverage distinguishes read files from enumerated files", () => {
  const markdown = renderMarkdown({
    ...report, coverage: {
      complete: false,
      counts: { filesRead: 1234, filesDiscovered: 1500, bytesRead: 120000 },
      issues: [{ code: "LIMIT", path: "example.txt" }]
    }
  });
  assert.match(markdown, /Read 1,234 of 1,500 enumerated files · 120,000 bytes read\./);
  assert.match(markdown, /\*\*LIMIT\*\*: example\.txt/);
  assert.doesNotMatch(markdown, /No coverage issues were recorded/);
});

test("Markdown does not turn missing or invalid coverage counts into zero", () => {
  const markdown = renderMarkdown({
    ...report, coverage: {
      complete: false, counts: { filesRead: 0, filesDiscovered: -1, bytesRead: undefined }, issues: []
    }
  });
  assert.match(markdown, /Read 0 of not available enumerated files · not available bytes read\./);
  assert.match(markdown, /No coverage issues were recorded\./);
  assert.match(markdown, /INCOMPLETE/);
  assert.doesNotMatch(markdown, /undefined|NaN/);
});

test("complete empty coverage preserves recorded zeros", () => {
  const markdown = renderMarkdown({
    ...report, coverage: {
      complete: true, counts: { filesRead: 0, filesDiscovered: 0, bytesRead: 0 }, issues: []
    }
  });
  assert.match(markdown, /Read 0 of 0 enumerated files · 0 bytes read\./);
  assert.match(markdown, /No coverage issues were recorded\./);
});
