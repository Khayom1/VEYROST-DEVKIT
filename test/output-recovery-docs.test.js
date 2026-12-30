import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

test("shorter output path examples preserve the artifact boundary and no-overwrite rule", t => {
  const guide = fs.readFileSync(new URL("../docs/cli-reference.md", import.meta.url), "utf8");
  assert.match(guide, /overlong output path \(`ENAMETOOLONG`\)/);
  assert.match(guide, /Older revisions may instead report/);
  assert.match(guide, /no fixed portable maximum filename length/);
  assert.match(guide, /veyrost-devkit \.\/project --json --output \.\/artifacts\/review\.json/);
  assert.match(guide, /veyrost-review snapshot \.\/project --output \.\/artifacts\/before\.json/);
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "devkit-output-docs-"));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  fs.mkdirSync(path.join(root,"project"));
  fs.mkdirSync(path.join(root,"artifacts"));
  fs.writeFileSync(path.join(root,"project","README.md"),"# Local fixture\n");
  const run = (cli,...args) => {
    const r = spawnSync(process.execPath,[fileURLToPath(new URL("../src/"+cli,import.meta.url)),...args],
      {cwd:root,encoding:"utf8",timeout:10000});
    assert.ifError(r.error);
    return r;
  };
  for (const [cli,args,file] of [
    ["cli.js",["./project","--json"],"review.json"],
    ["review-cli.js",["snapshot","./project"],"before.json"]
  ]) {
    const dest = "./artifacts/"+file;
    assert.equal(run(cli,...args,"--output",dest).status,0);
    const bytes = fs.readFileSync(path.join(root,dest));
    assert.doesNotThrow(()=>JSON.parse(bytes.toString("utf8")));
    assert.equal(run(cli,...args,"--output",dest).status,2);
    assert.deepEqual(fs.readFileSync(path.join(root,dest)),bytes);
  }
  assert.deepEqual(fs.readdirSync(path.join(root,"project")),["README.md"]);
});

test("temporary reservation recovery is distinct from an occupied final destination", () => {
  const guide = fs.readFileSync(new URL("../docs/cli-reference.md", import.meta.url), "utf8");
  const section = guide.split("If exclusive reservation of the temporary output file fails,")[1]
    .split("For an existing saved comparison")[0];
  assert.match(section,/Could not reserve a temporary output\s+file\. Choose another existing local directory or try again\./);
  assert.match(section,/local publication failure \(exit 2\)/);
  assert.match(section,/not evidence that the requested report already exists/);
  assert.match(section,/a pre-existing temporary file is left untouched/);
  assert.match(section,/Older\s+revisions may instead report that the output already exists/);
  assert.match(section,/Preserve\s+unfamiliar temporary files; do not delete them or use them as reports/);
  assert.match(section,/keeping earlier evidence intact/);
});
