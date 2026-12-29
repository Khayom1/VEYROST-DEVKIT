import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {markdownCheckLabel} from "../src/review-render.js";

const cli=fileURLToPath(new URL("../src/review-cli.js",import.meta.url));

test("detailed Markdown and text comparisons retain check confidence beside the actual rows",t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"devkit-check-confidence-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const project=path.join(root,"project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project,"README.md"),"# Workshop notes\n");
  const before=path.join(root,"before.json"),partial=path.join(root,"partial.json"),different=path.join(root,"different.json");
  const budget=path.join(root,"budget.json"),policy=path.join(root,"policy.json");
  fs.writeFileSync(budget,JSON.stringify({maxFileBytes:8}));
  fs.writeFileSync(policy,JSON.stringify({ignorePatterns:["ordinary/**"]}));
  const run=(expected,...args)=>{
    const result=spawnSync(process.execPath,[cli,...args],{encoding:"utf8",timeout:10000});
    assert.ifError(result.error);
    assert.equal(result.status,expected,result.stderr || result.stdout);
    return result.stdout;
  };
  run(0,"snapshot",project,"--output",before);
  run(4,"snapshot",project,"--config",budget,"--output",partial);
  run(0,"snapshot",project,"--config",policy,"--output",different);
  const note="These check changes are provisional until both snapshots are complete and compatible.";
  for(const [a,b,status] of [[before,before,0],[before,partial,4],[partial,before,4],[before,different,4]]){
    const args=["compare",a,b,"--fail-on","none","--format"];
    const data=JSON.parse(run(status,...args,"json"));
    const md=run(status,...args,"markdown"),text=run(status,...args,"text");
    const markdownSection=md.slice(md.indexOf("## Check changes"));
    const textSection=text.slice(text.indexOf("\nChecks:"));
    assert.equal(data.comparable,status===0);
    assert.equal(data.exitCode,status);
    if(status===4){
      assert.ok(markdownSection.startsWith("## Check changes (provisional)\n\n> "+note+"\n\n| Check |"));
      assert.ok(textSection.startsWith("\nChecks: [PROVISIONAL]\n  "+note+"\n"));
    }else{
      assert.ok(markdownSection.startsWith("## Check changes\n\n| Check |"));
      assert.ok(textSection.startsWith("\nChecks:\n"));
      assert.ok(!markdownSection.includes(note)&&!textSection.includes(note));
    }
    assert.ok(data.checks.length>0);
    const points=v=>v?v.points+"/"+v.possible+(v.passed?" PASS":" REVIEW"):"unobserved";
    for(const check of data.checks){
      assert.ok(markdownSection.includes("| "+markdownCheckLabel(check.id)+" | "+points(check.before)+" | "+points(check.after)+" | "+check.change+" |"));
      assert.ok(textSection.includes("  "+check.id+": "+points(check.before)+" → "+points(check.after)+" ["+check.change+"]"));
    }
  }
});
