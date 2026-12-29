import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { renderComparison, htmlUi } from "../src/review-render.js";
import { HTML_LOCALES } from "../src/html-locale.js";

const cli = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));
const warning = "Comparison is provisional. Missing findings are unobserved, never confirmed resolved.";

test("the resolved section itself explains provisional absence across all human report formats", t => {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "veyrost-resolved-confidence-"));
  t.after(() => fs.rmSync(root, {recursive:true,force:true}));
  const project = path.join(root, "project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "README.md"), "# Local workshop notes\n");
  const before = path.join(root,"before.json"), partial = path.join(root,"partial.json"), different = path.join(root,"different.json");
  const budget=path.join(root,"budget.json"), policy=path.join(root,"policy.json");
  fs.writeFileSync(budget,JSON.stringify({maxFileBytes:8}));
  fs.writeFileSync(policy,JSON.stringify({ignorePatterns:["unrelated/**"]}));
  const run=(expected,...args)=>{
    const r=spawnSync(process.execPath,[cli,...args],{encoding:"utf8",timeout:10000});
    assert.ifError(r.error);
    assert.equal(r.status,expected,r.stderr || r.stdout);
    return r.stdout;
  };
  run(0,"snapshot",project,"--output",before);
  run(4,"snapshot",project,"--config",budget,"--output",partial);
  run(0,"snapshot",project,"--config",policy,"--output",different);
  for(const [a,b,exit] of [[before,before,0],[before,partial,4],[partial,before,4],[before,different,4]]){
    const data=JSON.parse(run(exit,"compare",a,b,"--fail-on","none","--format","json"));
    assert.equal(data.comparable,exit===0);
    assert.equal(data.resolved.length,0);
    const terminal=renderComparison(data,"text").match(/\nResolved \(0\)\n([^\n]+)/)?.[1];
    const markdown=renderComparison(data,"markdown").match(/\n## Resolved\n\n([^\n]+)/)?.[1];
    assert.equal(terminal,"  "+(exit===4?warning:"None observed."));
    assert.equal(markdown,exit===4?"> "+warning:"None observed.");
    for(const locale of HTML_LOCALES){
      const html=renderComparison(data,"html",locale);
      const section=html.match(/<h2 id="report-resolved"[^>]*>.*?<\/section>/)?.[0];
      assert.ok(section,locale);
      const expected=htmlUi(locale,exit===4?warning:"None observed.");
      assert.ok(section.includes("<p>"+expected+"</p>"),locale);
      if(exit===4)assert.ok(!section.includes("<p>"+htmlUi(locale,"None observed.")+"</p>"),locale);
    }
    assert.deepEqual(JSON.parse(renderComparison(data,"json")),data);
  }
});
