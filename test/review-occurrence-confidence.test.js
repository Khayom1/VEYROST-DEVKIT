import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { compareSnapshots } from "../src/review-compare.js";
import { renderComparison, htmlUi, safeMarkdown } from "../src/review-render.js";
import { HTML_LOCALES } from "../src/html-locale.js";

test("occurrence-table row labels keep provisional context with the observed counts",t=>{
  const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-occurrence-confidence-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const cli=fileURLToPath(new URL("../src/review-cli.js",import.meta.url));
  const run=(status,...args)=>{
    const r=spawnSync(process.execPath,[cli,...args],{cwd:root,encoding:"utf8",timeout:10000});
    assert.ifError(r.error);assert.equal(r.status,status,r.stderr||r.stdout);return r.stdout;
  };
  const project=path.join(root,"project"),cfg=path.join(root,"config.json");
  fs.mkdirSync(project);
  fs.writeFileSync(cfg,JSON.stringify({maxFileBytes:1024}));
  const readme=path.join(project,"README.md"),before=path.join(root,"before.json"),
    after=path.join(root,"after.json"),partial=path.join(root,"partial.json");
  fs.writeFileSync(readme,"# Garden notes\nThis project keeps a small log of plants and garden tasks throughout the year.\n## Installation\nDownload the notes, open them in any plain text editor, and keep them offline.\n## Usage\nWrite the date and describe what changed near the path.\n## License\nSee the license file for reuse terms.\n");
  run(0,"snapshot",project,"--config",cfg,"--output",before);
  fs.writeFileSync(readme,"# Garden notes\n## Installation\n## Usage\n## License\n");
  run(0,"snapshot",project,"--config",cfg,"--output",after);
  fs.writeFileSync(path.join(project,"large.txt"),"a".repeat(2048));
  run(4,"snapshot",project,"--config",cfg,"--output",partial);
  const pairs=[[before,after,1],[before,partial,4],[before,before,0],[partial,after,4]];
  for(const [a,b,exit] of pairs){
    const input=[fs.readFileSync(a),fs.readFileSync(b)];
    const result=compareSnapshots(...input.map(bytes=>JSON.parse(bytes)),{failOn:"low"});
    assert.equal(result.exitCode,exit);
    const cliJSON=JSON.parse(run(exit,"compare",a,b,"--format","json","--fail-on","low"));
    assert.deepEqual(cliJSON,result);
    const md=run(exit,"compare",a,b,"--format","markdown","--fail-on","low");
    const table=md.split("| Classification | Occurrences |")[1].split("\n\n")[0];
    for(const [key,label] of [["introduced","Introduced"],["worsened","Worsened"]]){
      const suffix=exit===4?" (provisional)":"";
      assert.ok(table.includes("| "+safeMarkdown(label+suffix)+" | "+result.counts[key]+" |"));
    }
    for(const locale of HTML_LOCALES){
      const html=renderComparison(result,"html",locale);
      const summary=html.match(/<table><caption>[^<]+<\/caption>([\s\S]*?)<\/table>/)[1];
      for(const [key,label] of [["introduced","Introduced"],["worsened","Worsened"]]){
        const text=htmlUi(locale,label)+(exit===4?htmlUi(locale," (provisional)"):"");
        const heading=result.counts[key]?'<a class="comparison-jump" href="#report-'+key+'">'+text+"</a>":text;
        assert.ok(summary.includes('<th scope="row">'+heading+"</th><td>"+result.counts[key]+"</td>"),locale);
      }
    }
    assert.deepEqual([fs.readFileSync(a),fs.readFileSync(b)],input);
  }
});
