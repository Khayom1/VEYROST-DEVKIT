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

test("Markdown does not assert an empty issue list when recorded evidence is unavailable", () => {
  const completeClaim = {complete: true, counts: {filesRead: 1, filesDiscovered: 1, bytesRead: 8}};
  for (const issues of [undefined, null, "private-marker", {}, 0, false, [null], [{"code": "private-marker"}]]) {
    const meta = {...completeClaim, issues};
    const source = {...report, coverage: meta};
    const saved = JSON.stringify(source);
    const markdown = renderMarkdown(source);
    assert.match(markdown, /INCOMPLETE/);
    assert.match(markdown, /Coverage issue list unavailable or incomplete/);
    assert.match(markdown, /Capture fresh evidence with recorded coverage before using a gate/);
    assert.match(markdown, /grade not verified/);
    assert.doesNotMatch(markdown, /No coverage issues were recorded|Keep checks passing|private-marker|undefined/);
    assert.equal(JSON.stringify(source), saved);
  }
});

test("Markdown retains readable issue records without treating a malformed list as complete", () => {
  const coverage = {complete: false, counts: {filesRead: 1, filesDiscovered: 3, bytesRead: 8},
    issues: [null, {code: "LIMIT", path: "fixture.txt"}, {code: "MAX_ISSUES", path: "other.txt"}, "private-marker"]};
  const source = {...report, coverage};
  const saved = JSON.stringify(source);
  const markdown = renderMarkdown(source);
  assert.match(markdown, /Coverage issue list unavailable or incomplete/);
  assert.match(markdown, /\*\*LIMIT\*\*: fixture\.txt/);
  assert.match(markdown, /number of omitted issues is not recorded/);
  assert.match(markdown, /Capture fresh evidence with recorded coverage before using a gate/);
  assert.doesNotMatch(markdown, /No coverage issues were recorded|private-marker/);
  assert.equal(JSON.stringify(source), saved);
});
