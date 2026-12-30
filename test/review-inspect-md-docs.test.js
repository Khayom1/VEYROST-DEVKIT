import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {safeMarkdown} from "../src/review-render.js";

const root=fileURLToPath(new URL("../",import.meta.url));
const fixtures=path.join(root,"test","fixtures","review-docs");
const locales=["en","tg","ru","uz","tr","es","fr","de","pt","it","id","az","zh","hi","ja"];
const installed=process.env.VEYROST_MARKDOWN_DOCS_TEST_REVIEW_BIN;
if(installed) assert.ok(path.isAbsolute(installed),"use the absolute installed fixture launcher");
const requested=process.env.VEYROST_MARKDOWN_DOCS_EXPECT;
assert.ok(requested===undefined||["0","1"].includes(requested),"expected format: 0 or 1");
const expectedAliases=process.env.VEYROST_INSPECT_FORMAT_DOCS_EXPECT;
assert.ok(expectedAliases===undefined||["0","1"].includes(expectedAliases),"expected explicit aliases: 0 or 1");
const expectedLocaleCount=process.env.VEYROST_MARKDOWN_DOCS_EXPECT_LOCALES??"15";
assert.ok(["12","15"].includes(expectedLocaleCount),"expected exact Markdown locale count");
const expectedLocales=locales.slice(0,Number(expectedLocaleCount));

function setup(t,partial){
  const folder=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-md-docs-"));
  t.after(()=>fs.rmSync(folder,{recursive:true,force:true}));
  // No project, new capture or user evidence is accessed.
  fs.copyFileSync(path.join(fixtures,"before.json"),path.join(folder,"before.json"));
  fs.copyFileSync(path.join(fixtures,partial?"incomplete.json":"after.json"),path.join(folder,"after.json"));
  const originals=["before.json","after.json"].map(name=>fs.readFileSync(path.join(folder,name)));
  const guard=path.join(folder,"offline.cjs");
  fs.writeFileSync(guard,[
    'const fail=()=>{throw new Error("No network in compact Markdown docs fixture");};',
    'require("node:net").Socket.prototype.connect=fail;',
    'for(const name of ["lookup","resolve","resolve4","resolve6","reverse"]){',
    '  require("node:dns")[name]=fail; require("node:dns").promises[name]=fail;',
    '}',
    'require("node:dgram").createSocket=fail;',
    'globalThis.fetch=fail;',
  ].join("\n"));
  const env={...process.env,NODE_OPTIONS:[process.env.NODE_OPTIONS,"--require="+JSON.stringify(guard)].filter(Boolean).join(" ")};
  const run=(args,status)=>{
    // Only fixed saved-artifact commands, not a Markdown-derived shell.
    assert.ok(["inspect","compare"].includes(args[0]));
    const executable=installed||process.execPath;
    const params=installed?args:[path.join(root,"src","review-cli.js"),...args];
    const result=spawnSync(executable,params,{cwd:folder,env,encoding:"utf8",timeout:15000});
    assert.ifError(result.error);
    assert.equal(result.signal,null);
    assert.equal(result.status,status,result.stderr||result.stdout);
    if(status!==2)assert.equal(result.stderr,"");
    return result;
  };
  const unchanged=()=>{
    for(const [index,name] of ["before.json","after.json"].entries()){
      assert.deepEqual(fs.readFileSync(path.join(folder,name)),originals[index]);
    }
  };
  return {folder,run,unchanged};
}

function compactFrom(text){
  const [title,...fields]=text.trimEnd().split("\n");
  const caveat=fields.pop();
  return ["# "+safeMarkdown(title),"",...fields.map(field=>"- "+safeMarkdown(field)),"",safeMarkdown(caveat),""].join("\n");
}

for(const partial of [false,true]){
  test(`conditional single-snapshot Markdown documentation retains ${partial?"provisional exit 4":"complete exit 0"}`,t=>{
    const {folder,run,unchanged}=setup(t,partial);
    const status=partial?4:0,selected=partial?"after.json":"before.json";
    const inspectHelp=run(["inspect","--help"],0).stdout;
    const compareHelp=run(["compare","--help"],0).stdout;
    // Newer help lists values in one line instead of printing the literal
    // "--format markdown". Only an advertised explicit format list counts.
    const list=inspectHelp.match(/^Use --format TYPE: (.+)$/m)?.[1]??"";
    const values=list.replace(/\([^)]*\)/g,"").replace(/\bor\b/g,"")
      .replace(/\.$/,"").split(",").map(value=>value.trim()).filter(Boolean);
    const aliases=values.includes("text")&&values.includes("json");
    const supported=inspectHelp.includes("--format markdown")||values.includes("markdown");
    if(expectedAliases!==undefined)assert.equal(aliases,expectedAliases==="1","explicit text/json alias expectation");
    if(aliases)assert.deepEqual(values,["text","json","markdown"]);
    if(requested!==undefined)assert.equal(supported,requested==="1","explicit installed format expectation");
    const codes=(inspectHelp.match(/Use --locale CODE for text(?: only| or Markdown): ([a-z, ]+)/)?.[1]??"").split(",").map(code=>code.trim());
    if(requested==="1")assert.deepEqual(codes,expectedLocales);
    const base=["inspect",selected];
    const plain=run(base,status).stdout;
    const canonical=run([...base,"--json"],status).stdout;
    const machine=JSON.parse(canonical);
    assert.equal(machine.coverage.complete,!partial);
    assert.equal(machine.score.provisional,partial);
    assert.doesNotMatch(plain,/README\.md|\.gitignore|fingerprint|digest|before\.json|after\.json/);
    // Explicit selectors are aliases of the same previously available
    // summaries. Test both real help contracts and execute only fixed local
    // stored-artifact examples. Older aliases must actually be rejected.
    if(aliases){
      const text=run([...base,"--format","text"],status);
      assert.equal(text.stdout,plain);
      assert.equal(run([...base,"--format=text"],status).stdout,plain);
      assert.equal(run([...base,"--format","json"],status).stdout,canonical);
      assert.equal(run([...base,"--format=json"],status).stdout,canonical);
      assert.ok(!Object.hasOwn(machine,"report")&&!Object.hasOwn(machine,"digest"),
        "compact JSON is not the original portable snapshot");
      const jsonFile="inspection-explicit.json";
      run([...base,"--format=json","--output",jsonFile],status);
      const saved=fs.readFileSync(path.join(folder,jsonFile),"utf8");
      assert.equal(saved,canonical);
      const overwrite=run([...base,"--format=json","--output",jsonFile],2);
      assert.equal(overwrite.stdout,"");
      assert.match(overwrite.stderr,/never overwritten/i);
      assert.equal(fs.readFileSync(path.join(folder,jsonFile),"utf8"),saved);
      let textLocales=0;
      for(const locale of locales){
        const options=[...base,"--locale",locale];
        if(!codes.includes(locale)){
          assert.equal(run([...options,"--format","text"],2).stdout,"");
          continue;
        }
        const localized=run(options,status).stdout;
        assert.equal(run([...options,"--format","text"],status).stdout,localized);
        textLocales++;
      }
      if(expectedAliases==="1")assert.equal(textLocales,expectedLocales.length);
      if(codes.includes("tg")){
        const args=[...base,"--locale","tg"];
        const localized=run(args,status).stdout;
        const file="inspection-explicit-tg.txt";
        run([...args,"--format=text","--output",file],status);
        assert.equal(fs.readFileSync(path.join(folder,file),"utf8"),localized);
        if(inspectHelp.includes("--quiet-save")){
          const quiet=run([...args,"--format=text","--output","inspection-quiet-tg.txt","--quiet-save"],status);
          assert.equal(quiet.stdout,"");
          assert.equal(fs.readFileSync(path.join(folder,"inspection-quiet-tg.txt"),"utf8"),localized);
        }
      }
      const absent="private-missing.json",output="never-created-alias.json";
      for(const flags of [["--json","--format=json"],["--format=text","--format=markdown"],
        ["--format=json","--locale=tg"],["--format=json","--quiet-save"]]) {
        const refused=run(["inspect",absent,"--output",output,...flags],2);
        assert.equal(refused.stdout,"");
        assert.match(refused.stderr,/more than once|--locale.*JSON|--quiet-save.*--output/);
        assert.doesNotMatch(refused.stderr,/private-missing|never-created-alias/);
        assert.ok(!fs.existsSync(path.join(folder,output)));
      }
    } else {
      for(const flags of [["--format","text"],["--format=text"],["--format","json"],["--format=json"]]){
        const refused=run([...base,...flags,"--output","never-created-alias.json"],2);
        assert.equal(refused.stdout,"");
        assert.ok(refused.stderr);
        assert.ok(!fs.existsSync(path.join(folder,"never-created-alias.json")));
      }
    }
    let checked=0,tajik;
    // Validate the documented new example only with actual installed help.
    // Older help takes the explicit fallback branch, not a false success.
    if(supported){
      for(const locale of locales){
        const file=`inspection-${locale}.md`;
        if(!codes.includes(locale)){
          const refused=run([...base,"--format","markdown","--locale",locale,"--output",file],2);
          assert.equal(refused.stdout,"");
          assert.ok(!fs.existsSync(path.join(folder,file)));
          continue;
        }
        run([...base,"--format","markdown","--locale",locale,"--output",file],status);
        const markdown=fs.readFileSync(path.join(folder,file),"utf8");
        assert.match(markdown,/^# /);
        assert.equal(markdown.split("\n").filter(line=>line.startsWith("- ")).length,7);
        assert.equal(markdown.includes("\\[PROVISIONAL\\]"),partial);
        assert.doesNotMatch(markdown,/README\.md|\.gitignore|fingerprint|digest|ruleId|before\.json|after\.json/);
        assert.ok(markdown.includes(machine.capturedAt));
        checked++;
        if(locale==="tg"){
          tajik=markdown;
          assert.equal(markdown,compactFrom(run([...base,"--locale","tg"],status).stdout));
        }
      }
      assert.ok(checked>0,"advertised Markdown must have a usable locale");
      if(requested==="1")assert.equal(checked,expectedLocales.length);
      if(tajik){
        const file=path.join(folder,"inspection-tg.md");
        const refused=run([...base,"--format","markdown","--locale","tg","--output","inspection-tg.md"],2);
        assert.equal(refused.stdout,"");
        assert.match(refused.stderr,/never overwritten/i);
        assert.equal(fs.readFileSync(file,"utf8"),tajik);
        if(inspectHelp.includes("--quiet-save")){
          const quiet=run([...base,"--format","markdown","--locale","tg","--output","inspection-quiet.md","--quiet-save"],status);
          assert.equal(quiet.stdout,"");
          assert.equal(fs.readFileSync(path.join(folder,"inspection-quiet.md"),"utf8"),tajik);
        }
      }
    } else {
      for(const locale of ["en","zh","hi","ja"]){
        const refused=run([...base,"--format","markdown","--locale",locale,"--output","inspection-never.md"],2);
        assert.equal(refused.stdout,"");
        assert.ok(refused.stderr);
        assert.ok(!fs.existsSync(path.join(folder,"inspection-never.md")));
      }
      assert.equal(checked,0);
    }
    // Separate two-snapshot decision and unchanged machine comparison.
    const compare=["compare","before.json","after.json"];
    const aggregate=JSON.parse(run([...compare,"--format","summary-json"],status).stdout);
    assert.equal(aggregate.exitCode,status);
    assert.equal(aggregate.comparable,!partial);
    assert.equal(aggregate.status,partial?"incomplete":"pass");
    const textCodes=(compareHelp.match(/summary\/summary-md: ([a-z, ]+)/)?.[1]??"").split(",").map(code=>code.trim());
    if(compareHelp.includes("summary-md")&&textCodes.includes("tg")){
      run([...compare,"--format","summary-md","--locale","tg","--output","comparison-tg.md"],status);
      const report=fs.readFileSync(path.join(folder,"comparison-tg.md"),"utf8");
      assert.match(report,/^# /);
      assert.match(report,/^## /m);
      assert.ok(report.includes(partial?"INCOMPLETE":"PASS"));
      if(tajik)assert.notEqual(report,tajik);
      assert.doesNotMatch(report,/README\.md|\.gitignore|fingerprint|digest|before\.json|after\.json/);
    } else {
      assert.match(run([...compare,"--format","summary"],status).stdout,new RegExp("Exit code: "+status));
    }
    assert.equal(run(base,status).stdout,plain);
    assert.equal(run([...base,"--json"],status).stdout,canonical);
    unchanged();
  });
}

for(const partial of [false,true]){
  test(`documented inspect aliases preserve ${partial?"incomplete":"complete"} evidence and output rules`,t=>{
    const {folder,run,unchanged}=setup(t,partial);
    const status=partial?4:0,selected=partial?"after.json":"before.json";
    const help=run(["inspect","--help"],0).stdout;
    const aliases=help.includes("Format aliases: terminal = text; md = markdown.");
    const expected=process.env.VEYROST_INSPECT_SHORT_ALIAS_DOCS_EXPECT;
    if(expected!==undefined){
      assert.ok(["0","1"].includes(expected));
      assert.equal(aliases,expected==="1");
    }
    const base=["inspect",selected];
    for(const [alias,canonical] of [["terminal","text"],["md","markdown"]]){
      if(!aliases){
        const refused=run([...base,"--format",alias,"--output","alias-not-written.md"],2);
        assert.equal(refused.stdout,"");
        assert.ok(!fs.existsSync(path.join(folder,"alias-not-written.md")));
        continue;
      }
      const locale=["--locale","tg"];
      const canonicalResult=run([...base,"--format",canonical,...locale],status).stdout;
      assert.equal(run([...base,"--format",alias,...locale],status).stdout,canonicalResult);
      const dest=alias+".txt";
      const saved=run([...base,"--format",alias,...locale,"--output",dest,"--quiet-save"],status);
      assert.equal(saved.stdout,"");
      assert.equal(fs.readFileSync(path.join(folder,dest),"utf8"),canonicalResult);
      for(const again of [canonical,"json"]){
        const refused=run(["inspect","missing-input.json","--format",alias,"--format",again,"--output","not-written.txt"],2);
        assert.equal(refused.stdout,"");
        assert.match(refused.stderr,/more than once/);
        assert.ok(!fs.existsSync(path.join(folder,"not-written.txt")));
      }
    }
    unchanged();
  });
}
