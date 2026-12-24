import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { REVIEW_LOCALES, reviewText } from "../src/review-locale.js";
import { safeMarkdown } from "../src/review-render.js";

const cli=fileURLToPath(new URL("../src/review-cli.js",import.meta.url));
function fixture(t) {
  const cwd=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-summary-markdown-"));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  const project=path.join(cwd,"ordinary-fixture");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project,"README.md"),"# Ordinary synthetic docs\n");
  fs.writeFileSync(path.join(project,"LICENSE"),"MIT License\n");
  fs.writeFileSync(path.join(project,"private-fixture-detail.txt"),"Ordinary text.\n");
  const run=(status,...args)=>{
    const result=spawnSync(process.execPath,[cli,...args],{cwd,encoding:"utf8",timeout:10000});
    assert.ifError(result.error);
    assert.equal(result.signal,null);
    assert.equal(result.status,status,result.stderr || result.stdout);
    if(status!==2) assert.equal(result.stderr,"");
    return result;
  };
  run(0,"snapshot","ordinary-fixture","-o","before.json");
  fs.unlinkSync(path.join(project,"LICENSE"));
  run(0,"snapshot","ordinary-fixture","-o","after.json");
  fs.writeFileSync(path.join(cwd,"bounded.json"),'{"maxFileBytes":1}');
  run(4,"snapshot","ordinary-fixture","--config","../bounded.json","-o","partial.json");
  fs.writeFileSync(path.join(cwd,"different-config.json"),'{"ignorePatterns":["private-fixture-detail.txt"]}');
  run(0,"snapshot","ordinary-fixture","--config","../different-config.json","-o","different.json");
  return {cwd,run};
}

test("compact Markdown retains only existing human aggregate outcome in all 12 locales", t=>{
  const {cwd,run}=fixture(t);
  const originals=Object.fromEntries(["before.json","after.json","partial.json","different.json"].map(name=>[name,fs.readFileSync(path.join(cwd,name))]));
  for (const [status,second,threshold] of [
    [0,"before.json","medium"],[1,"after.json","medium"],[0,"after.json","none"],
    [4,"partial.json","none"],[4,"different.json","none"]
  ]) {
    const args=["compare","before.json",second,"--fail-on",threshold];
    const fullBytes=run(status,...args,"--json").stdout;
    const compactBytes=run(status,...args,"--format","summary-json").stdout;
    const full=JSON.parse(fullBytes);
    const original=run(status,...args,"--format","summary-md").stdout;
    for (const locale of REVIEW_LOCALES) {
      const human=run(status,...args,"--format","summary","--locale",locale).stdout.trimEnd().split("\n");
      const markdown=run(status,...args,"--format","summary-md","--locale="+locale).stdout;
      const [title,decision,...fields]=human;
      const guidance=fields.pop(),coverage=fields.splice(-2);
      assert.ok(markdown.startsWith("# "+safeMarkdown(title)+"\n\n"));
      const expectedDecision=locale==="en" && full.comparable && threshold==="none"
        ? reviewText("en","Finding threshold is disabled ({threshold}). Existing debt remains visible. Completeness and compatibility still apply.",{threshold:"none"})
        : decision;
      assert.ok(markdown.includes(safeMarkdown(expectedDecision)+"\n\n"));
      for (const field of fields) assert.ok(markdown.includes("- "+safeMarkdown(field)+"\n"),field);
      assert.ok(markdown.includes("## "+safeMarkdown(reviewText(locale,"Coverage"))+"\n\n"));
      for (const field of coverage) assert.ok(markdown.includes("- "+safeMarkdown(field)+"\n"),field);
      assert.ok(markdown.endsWith(safeMarkdown(guidance)+"\n"));
      assert.equal(markdown.includes("\\[PROVISIONAL\\]"),status===4);
      assert.doesNotMatch(markdown,/private-fixture|ordinary-fixture|before\.json|after\.json|fingerprint|digest|generatedAt|policyFingerprint|ruleId|location|<script/i);
      if(locale==="en") assert.equal(markdown,original);
      else assert.notEqual(markdown,original);
      for(const reason of full.reasons) assert.ok(markdown.includes(safeMarkdown(reason)),"canonical reason displayed after Markdown escaping");
      if(locale==="tg") {
        const saved=`medium-${second}-${threshold}.md`;
        run(status,...args,"--format","summary-md","--locale","tg","--output",saved);
        assert.equal(fs.readFileSync(path.join(cwd,saved),"utf8"),markdown);
        const blocked=run(2,...args,"--format","summary-md","--locale","tg","--output",saved);
        assert.equal(blocked.stdout,"");
        assert.match(blocked.stderr,/never overwritten/i);
        assert.equal(fs.readFileSync(path.join(cwd,saved),"utf8"),markdown);
      }
    }
    assert.equal(run(status,...args,"--json").stdout,fullBytes);
    assert.equal(run(status,...args,"--format","summary-json").stdout,compactBytes);
  }
  for(const [name,bytes] of Object.entries(originals)) assert.deepEqual(fs.readFileSync(path.join(cwd,name)),bytes);
});

test("summary-md locale and output choices are explicit, invalid combinations do not read or write",t=>{
  const {cwd,run}=fixture(t);
  const output="never-written.md",args=["compare","missing-before.json","missing-after.json","--output",output];
  for (const extra of [
    ["--format","summary-md","--json"],
    ["--format","summary-md","--locale=tg","--locale=ru"],
    ["--format","summary-md","--locale","unrecognized-private-locale"],
    ["--format","markdown","--locale=tg"]
  ]) {
    const result=run(2,...args,...extra);
    assert.equal(result.stdout,"");
    assert.doesNotMatch(result.stderr,/missing-before|missing-after|never-written|unrecognized-private-locale/i);
    assert.ok(!fs.existsSync(path.join(cwd,output)));
  }
  assert.match(run(0,"compare","--help").stdout,/summary-md/);
});
