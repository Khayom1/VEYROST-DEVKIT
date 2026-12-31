import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));
const doc = fs.readFileSync(new URL("../docs/review.md", import.meta.url), "utf8");
test("blocked comparison guide maps every reason to safe recapture", () => {
  const section = doc.split("### Recover from a blocked comparison")[1].split("### A missing finding")[0];
  for (const code of ["BEFORE_INCOMPLETE", "AFTER_INCOMPLETE", "POLICY_MISMATCH", "TOOL_VERSION_MISMATCH", "CHECK_POLICY_MISMATCH"]) {
    assert.ok(section.includes("| `" + code + "` |"));
  }
  assert.match(section, /Older terminal or Markdown reports may show just the codes/);
  assert.match(section, /Never edit a snapshot to\s+manufacture a passing gate/);
  assert.match(section, /keep the comparison provisional/);
});
test("stored captures retain blocked reasons across older and newer formats", t => {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "devkit-blocked-guide-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, "project"));
  fs.writeFileSync(path.join(root, "project", "README.md"), "# Ordinary fixture notes\n");
  fs.writeFileSync(path.join(root, "bounded.json"), '{"maxFileBytes":8}');
  const run = (status, ...args) => {
    const result = spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: "utf8", timeout: 30000 });
    assert.ifError(result.error);
    assert.equal(result.status, status, result.stderr || result.stdout);
    assert.equal(result.stderr, "");
    return result.stdout;
  };
  run(0, "snapshot", "project", "--output", "complete.json");
  run(4, "snapshot", "project", "--config", "../bounded.json", "--output", "partial.json");
  const old = fs.readFileSync(path.join(root, "complete.json"));
  const compare = (a,b,format,status=4) => run(status,"compare",a,b,"--fail-on","none","--format",format);
  const source = fs.readFileSync(new URL("../src/review-render.js", import.meta.url), "utf8");
  const newer = source.includes('lines.push("Reasons: " + result.reasons.map(safeTerminal)');
  for (const [a,b,code,action] of [
    ["partial.json","complete.json","BEFORE_INCOMPLETE","capture the original baseline again."],
    ["complete.json","partial.json","AFTER_INCOMPLETE","capture the candidate again."],
  ]) {
    const result = JSON.parse(compare(a,b,"json"));
    assert.equal(result.exitCode,4);
    assert.equal(result.comparable,false);
    assert.ok(result.reasons.includes(code));
    assert.ok(compare(a,b,"html").includes(action));
    for (const format of ["text","markdown"]) {
      const detail = compare(a,b,format);
      assert.ok(detail.includes(format==="markdown"?code.replaceAll("_","\\_"):code));
      assert.equal(detail.includes("Why this comparison cannot pass:"),newer);
      assert.equal(detail.includes(action),newer);
      assert.doesNotMatch(compare("complete.json","complete.json",format,0),/Why this comparison cannot pass:/);
    }
    const aggregate=JSON.parse(compare(a,b,"summary-json"));
    assert.deepEqual(aggregate.reasons,result.reasons);
    assert.equal(aggregate.exitCode,4);
    assert.doesNotMatch(JSON.stringify(aggregate),/complete\.json|partial\.json/);
  }
  assert.deepEqual(fs.readFileSync(path.join(root,"complete.json")),old);
});
