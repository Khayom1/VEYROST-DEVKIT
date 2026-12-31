import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));

test("scan HTML reports read and enumerated files together, even with incomplete coverage", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-html-counts-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Local example\n");
  fs.writeFileSync(path.join(project, "notes.md"), "An ordinary example line.\n".repeat(20));
  fs.writeFileSync(path.join(project, "palette.dat"), "blue");
  const budget = path.join(root, "budget.json");
  fs.writeFileSync(budget, JSON.stringify({ maxFileBytes: 64 }));

  function scan(format, exit, options) {
    const result = spawnSync(process.execPath, [scanner, project, "--format", format, ...options], {
      encoding: "utf8", timeout: 10000
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(result.status, exit, result.stderr);
    return result.stdout;
  }

  for (const [exit, read, options] of [[0, 2, []], [4, 1, ["--config", budget]]]) {
    const { counts, complete } = JSON.parse(scan("json", exit, options)).coverage;
    assert.equal(complete, exit === 0);
    assert.equal(counts.filesDiscovered, 3);
    assert.equal(counts.filesRead, read);
    assert.equal(counts.unsupportedFiles, 1);
    const html = scan("html", exit, options);
    const coverage = html.match(/<h2 id="report-coverage" tabindex="-1">Coverage<\/h2><p>([^<]+)<\/p>/);
    assert.ok(coverage, "Coverage starts with a readable paragraph");
    assert.equal(coverage[1], "Read " + read + " of 3 enumerated files · " + counts.bytesRead + " bytes read");
    if (exit === 4) assert.match(html, /INCOMPLETE: the score and findings/);
  }
});

test("HTML coverage preserves zero and labels unavailable counts in every interface locale", async () => {
  const { renderHtml } = await import("../src/html-report.js");
  const { HTML_LOCALES, htmlText } = await import("../src/html-locale.js");
  const { safeHtml } = await import("../src/review-render.js");
  const base = {
    tool: "VEYROST-DEVKIT",
    summary: {score: 80, grade:"B", filesScanned:0, checksPassed:0, checksTotal:0, findings:0},
    checks: [], findings:[]
  };
  for (const locale of HTML_LOCALES) {
    const unknown = htmlText(locale, "not available");
    for (const counts of [undefined, {filesRead:0, filesDiscovered:-1, bytesRead:"bad-count"}]) {
      const report = {...base, coverage:{complete:false, issues:[], counts}};
      const expected = safeHtml(htmlText(locale, "Read {read} of {discovered} enumerated files · {bytes} bytes read", {
        read: counts ? "0" : unknown, discovered: unknown, bytes: unknown
      }));
      const html = renderHtml(report,locale);
      assert.ok(html.includes("<p>"+expected+"</p>"),locale);
      assert.doesNotMatch(html,/bad-count|undefined|NaN/);
    }
  }
});

test("HTML preserves readable coverage evidence without inventing an empty list in every locale", async () => {
  const { renderHtml } = await import("../src/html-report.js");
  const { HTML_LOCALES, htmlText } = await import("../src/html-locale.js");
  const { safeHtml } = await import("../src/review-render.js");
  const label = "Coverage issue list unavailable or incomplete; only readable recorded issues are shown.";
  const action = "Capture fresh evidence with recorded coverage before using a gate.";
  const base = {tool:"VEYROST-DEVKIT",summary:{score:80,grade:"B",filesScanned:1,
    checksPassed:0,checksTotal:0,findings:0},checks:[],findings:[]};
  for (const locale of HTML_LOCALES) {
    for (const issues of [undefined,null,"private-marker",{},false,[null],
      [null,{code:"LIMIT",path:"fixture<&>.txt"},{code:"MAX_ISSUES",path:"other.txt"},"private-marker"]]) {
      const report={...base,coverage:{complete:true,counts:{filesDiscovered:2,filesRead:1,bytesRead:8},issues}};
      const original=JSON.stringify(report);
      const html=renderHtml(report,locale);
      const expectedLabel=htmlText(locale,label),expectedAction=htmlText(locale,action);
      assert.ok(html.includes(safeHtml(expectedLabel)),locale);
      assert.ok(html.includes(safeHtml(expectedAction)),locale);
      if(locale!=="en"){
        assert.notEqual(expectedLabel,label,locale);
        assert.notEqual(expectedAction,action,locale);
      }
      assert.ok(html.includes(safeHtml(htmlText(locale,"Provisional score; grade not verified"))),locale);
      assert.ok(!html.includes(safeHtml(htmlText(locale,"No coverage issues were recorded."))),locale);
      assert.doesNotMatch(html,/private-marker|fixture<&>|undefined/);
      if(Array.isArray(issues)&&issues.length>1){
        assert.ok(html.includes("fixture&lt;&amp;&gt;.txt"),locale);
        assert.match(html,/MAX_ISSUES/);
      }
      assert.equal(JSON.stringify(report),original);
    }
  }
});
