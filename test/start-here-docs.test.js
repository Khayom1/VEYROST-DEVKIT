import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root=fileURLToPath(new URL("../",import.meta.url));
const read=name=>fs.readFileSync(path.join(root,name),"utf8");
const locales=["en","tg","ru","uz","tr","es","fr","de","pt","it","id","az","zh","hi","ja"];
const onboarding=read("docs/start-here.md");

test("multilingual start-here navigation reaches existing local setup, review and contributor guides",()=>{
  assert.ok(!onboarding.includes("\ufffd"));
  const [header,...sections]=onboarding.split(/^## ([a-z]{2})$/m);
  assert.deepEqual(sections.filter((_,i)=>i%2===0),locales);
  const readme=read("README.md");
  const englishLabels=["English","Tajik","Russian","Uzbek (Latin)","Turkish","Spanish","French","German","Portuguese","Italian","Indonesian","Azerbaijani (Latin)","Simplified Chinese","Hindi","Japanese"];
  assert.ok(readme.includes("**Documentation in 15 languages:** "+
    locales.map((code,index)=>`[${englishLabels[index]}](docs/start-here.md#${code})`).join(" · ")));
  assert.doesNotMatch(readme,/[\p{Script=Cyrillic}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Devanagari}]/u);

  const quick=read("docs/review-languages.md");
  const selection=read("docs/report-selection.md");
  for(const [i,locale] of locales.entries()) {
    const section=sections[2*i+1];
    assert.ok(header.includes("](#"+locale+")"));
    assert.ok(readme.includes("(docs/start-here.md#"+locale+")"));
    for(const link of [
      "privacy.md",
      "../README.md#install-from-source",
      "#local-help-checks",
      "review-languages.md#"+locale,
      "report-selection.md#the-decision-in-your-language",
      "../CONTRIBUTING.md",
      "report-selection.md#repeat-the-documentation-check-offline"
    ]) assert.ok(section.includes("]("+link+")"),locale+":"+link);
    assert.match(quick,new RegExp("^## "+locale+"$","m"));
  }
  assert.match(readme,/^## Install from source$/m);
  assert.match(onboarding,/^## Local help checks$/m);
  assert.match(selection,/^## The decision in your language$/m);
  assert.match(selection,/^## Repeat the documentation check offline$/m);
  assert.ok(read("docs/privacy.md").includes("## Data processed and retained"));
  assert.ok(read("docs/benchmark.md").length);
  assert.ok(readme.includes("docs/package-portability.md"));
  assert.ok(onboarding.includes("package-portability.md"));
  const portability=read("docs/package-portability.md");
  assert.ok(portability.includes("node scripts/package-stored-path-smoke.mjs"));
  assert.ok(portability.includes("(review.md#reports-and-output-files)"));
  assert.match(read("docs/review.md"),/^## Reports and output files$/m);
  assert.ok(read("CONTRIBUTING.md").includes("docs/start-here.md"));
  assert.ok(read("CONTRIBUTING.md").includes("report-selection.md#repeat-the-documentation-check-offline"));
});

test("the two onboarding example blocks contain only exact inert help/version commands",t=>{
  const installed=["veyrost-devkit --version","veyrost-review --version","veyrost-devkit --help","veyrost-review --help"];
  const source=["node src/cli.js --version","node src/review-cli.js --version","node src/cli.js --help","node src/review-cli.js --help"];
  const blocks=[...onboarding.matchAll(/```sh\n([\s\S]*?)\n```/g)].map(m=>m[1]);
  assert.deepEqual(blocks,[installed.join("\n"),source.join("\n")]);
  // Do not execute Markdown command strings. Invoke the known CLI entry
  // points with only the fixed inert flags, even from an unrelated folder.
  const folder=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-start-here-"));
  t.after(()=>fs.rmSync(folder,{recursive:true,force:true}));
  const marker=path.join(folder,"veyrost.config.json");
  const guard=path.join(folder,"offline.cjs");
  fs.writeFileSync(marker,"{private-fixture-not-a-config}");
  fs.writeFileSync(guard,[
    'const fail=()=>{ throw new Error("No network in docs onboarding fixture"); };',
    'require("node:net").Socket.prototype.connect=fail;',
    'for(const key of ["lookup","resolve","resolve4","resolve6","reverse"]){',
    '  require("node:dns")[key]=fail;require("node:dns").promises[key]=fail;',
    '}',
    'require("node:dgram").createSocket=fail;',
    'globalThis.fetch=fail;'
  ].join("\n"));
  const original=fs.readFileSync(marker);
  const version=JSON.parse(read("package.json")).version;
  for(const relative of ["src/cli.js","src/review-cli.js"]) {
    for(const flag of ["--version","--help"]) {
      const r=spawnSync(process.execPath,["--require",guard,path.join(root,relative),flag],{
        cwd:folder,encoding:"utf8",timeout:10000
      });
      assert.ifError(r.error);
      assert.equal(r.signal,null);
      assert.equal(r.status,0,r.stderr);
      assert.equal(r.stderr,"");
      if(flag==="--version") assert.equal(r.stdout,version+"\n");
      else assert.match(r.stdout,/VEYROST/i);
      assert.doesNotMatch(r.stdout,/private-fixture-not-a-config/);
    }
  }
  assert.deepEqual(fs.readFileSync(marker),original);
  assert.deepEqual(fs.readdirSync(folder).sort(),["offline.cjs","veyrost.config.json"]);
});
