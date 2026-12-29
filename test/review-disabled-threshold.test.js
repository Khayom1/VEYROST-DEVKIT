import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));
const disabled = "Finding threshold is disabled (none). Existing debt remains visible. Completeness and compatibility still apply.";
test("detailed comparison reports explain disabled gates without implying findings are absent", t => {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-disabled-gate-"));
  t.after(() => fs.rmSync(root, {recursive:true,force:true}));
  const project = path.join(root,"project");
  fs.mkdirSync(project);
  const cfg = path.join(root,"config.json");
  fs.writeFileSync(cfg,JSON.stringify({maxFileBytes:1024}));
  const readme = path.join(project,"README.md");
  fs.writeFileSync(readme,"# Garden notes\nThis project keeps a small log of plants and garden tasks throughout the year.\n## Installation\nDownload the notes, open them in any plain text editor, and keep them offline.\n## Usage\nWrite the date and describe what changed near the path.\n## License\nSee the license file for reuse terms.\n");
  const before = path.join(root,"before.json"), after = path.join(root,"after.json"), partial = path.join(root,"partial.json");
  function run(status,...args) {
    const r = spawnSync(process.execPath,[cli,...args],{cwd:root,encoding:"utf8",timeout:10000});
    assert.ifError(r.error); assert.equal(r.status,status,r.stderr||r.stdout); return r.stdout;
  }
  run(0,"snapshot",project,"--config",cfg,"--output",before);
  fs.writeFileSync(readme,"# Garden notes\n## Installation\n## Usage\n## License\n");
  run(0,"snapshot",project,"--config",cfg,"--output",after);
  fs.writeFileSync(path.join(project,"large.txt"),"a".repeat(2048));
  run(4,"snapshot",project,"--config",cfg,"--output",partial);
  const compare = (status,candidate,level,format)=>run(status,"compare",before,candidate,"--fail-on",level,"--format",format);
  const machine = JSON.parse(compare(0,after,"none","json"));
  assert.equal(machine.gate.threshold,"none"); assert.equal(machine.counts.introduced,1);
  for(const format of ["text","markdown","html"]) {
    const output = compare(0,after,"none",format);
    assert.ok(output.includes(disabled),format);
    assert.doesNotMatch(output,/meet the none threshold/);
    assert.ok(output.includes(machine.introduced[0].ruleId),format);
    const invalid = compare(4,partial,"none",format);
    assert.ok(!invalid.includes(disabled),format);
    assert.match(invalid,/Comparison is provisional/);
    const failed = compare(1,after,"low",format);
    assert.match(failed,/Introduced or worsened findings meet the low threshold/);
    assert.ok(!failed.includes(disabled),format);
  }
  const again = JSON.parse(compare(0,after,"none","json"));
  assert.deepEqual(again,machine);
});
