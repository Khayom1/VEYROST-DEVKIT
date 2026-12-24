import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";

const root=fileURLToPath(new URL("../",import.meta.url));
const fixtures=path.join(root,"test","fixtures","review-docs");
const locales=["en","tg","ru","uz","tr","es","fr","de","pt","it","id","az","zh","hi","ja"];
const selected=process.env.VEYROST_LANGUAGE_CHOICE_TEST_REVIEW_BIN;
if(selected)assert.ok(path.isAbsolute(selected),"choose an absolute installed launcher");
const expectChooser=process.env.VEYROST_LANGUAGE_CHOICE_EXPECT;
const expectHtml=process.env.VEYROST_LANGUAGE_CHOICE_EXPECT_HTML;
const expectCompact=process.env.VEYROST_LANGUAGE_CHOICE_EXPECT_COMPACT;
assert.ok(expectChooser===undefined||["0","1"].includes(expectChooser));
assert.ok(expectHtml===undefined||["9","12","15"].includes(expectHtml));
assert.ok(expectCompact===undefined||["0","9","12","15"].includes(expectCompact));

test("language-choice page has exact inert commands, fifteen localized rows and local destinations",()=>{
  const doc=fs.readFileSync(path.join(root,"docs/language-choice.md"),"utf8");
  assert.deepEqual([...doc.matchAll(/```sh\n([\s\S]*?)\n```/g)].map(m=>m[1]),[
    "veyrost-review --help\nveyrost-review inspect --help\nveyrost-review compare --help",
    "veyrost-review guide --help",
    "veyrost-review guide --locales",
    "node --test test/review-language-choice-docs.test.js"
  ]);
  assert.ok(doc.includes("Only when that help explicitly advertises `--locales`"));
  assert.ok(doc.includes("not the document\nlanguage tags `uz-Latn`, `az-Latn` or `zh-Hans`"));
  assert.ok(doc.includes("do not add `--locale` to JSON"));
  const rows=doc.split("\n").filter(line=>line.startsWith("| ["));
  assert.deepEqual(rows.map(line=>line.match(/review-languages\.md#([a-z]{2})/)[1]),locales);
  for(const [index,line] of rows.entries()){
    for(const marker of ["`"+locales[index]+"`","`Compact review`","`HTML`","`yes`","`no`","`en`","JSON"]){
      assert.ok(line.includes(marker),line);
    }
  }
  const incoming=["start-here.md","review-languages.md","report-selection.md"];
  for(const name of incoming){
    const page=fs.readFileSync(path.join(root,"docs",name),"utf8");
    assert.ok(page.includes("](language-choice.md)"),name);
  }
  for(const match of doc.matchAll(/\]\(([^)]+)\)/g)){
    const [relative,anchor]=match[1].split("#");
    const file=path.resolve(root,"docs",relative);
    assert.ok(fs.existsSync(file),relative);
    if(anchor&&file.endsWith(".md")){
      const headings=[...fs.readFileSync(file,"utf8").matchAll(/^#+ (.+)$/gm)]
        .map(m=>m[1].toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu,"").replaceAll(" ","-"));
      assert.ok(headings.includes(anchor),match[1]);
    }
  }
});

function fixture(t){
  const work=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-choice-docs-"));
  t.after(()=>fs.rmSync(work,{recursive:true,force:true}));
  for(const name of ["before.json","after.json"]){
    fs.copyFileSync(path.join(fixtures,name),path.join(work,name));
  }
  const marker=path.join(work,"veyrost.config.json");
  fs.writeFileSync(marker,"private-synthetic-configuration-not-for-commands\n");
  const names=fs.readdirSync(work).sort();
  const originals=Object.fromEntries(names.map(name=>[name,fs.readFileSync(path.join(work,name))]));
  const guard=path.join(work,"offline.cjs");
  fs.writeFileSync(guard,[
    "const fail=()=>{throw new Error('Network prohibited in language choice docs fixture');};",
    'require("node:net").Socket.prototype.connect=fail;',
    'for(const k of ["lookup","resolve","resolve4","resolve6","reverse"]){',
    '  require("node:dns")[k]=fail;require("node:dns").promises[k]=fail;',
    '}',
    'require("node:dgram").createSocket=fail;',
    'globalThis.fetch=fail;',
  ].join("\n"));
  const executable=selected||process.execPath;
  const prefix=selected?[]:[path.join(root,"src","review-cli.js")];
  const env={...process.env,LC_ALL:"C",LANG:"C",
    NODE_OPTIONS:[process.env.NODE_OPTIONS,"--require="+JSON.stringify(guard)].filter(Boolean).join(" ")};
  function run(args,expected=0){
    // Fixed known help/guide and selected frozen-artifact commands only.
    assert.ok(["--help","guide","inspect","compare"].includes(args[0]));
    const result=spawnSync(executable,[...prefix,...args],{
      cwd:work,env,encoding:"utf8",timeout:15000
    });
    assert.ifError(result.error);
    assert.equal(result.signal,null);
    assert.equal(result.status,expected,result.stderr||result.stdout);
    if(expected===0)assert.equal(result.stderr,"");
    else assert.equal(result.stdout,"");
    return result.stdout;
  }
  function unchanged(){
    assert.deepEqual(fs.readdirSync(work).sort(),[...names,"offline.cjs"].sort());
    for(const [name,value] of Object.entries(originals)) {
      assert.deepEqual(fs.readFileSync(path.join(work,name)),value);
    }
  }
  return {run,unchanged};
}

const codes=(text,pattern)=>(text.match(pattern)?.[1]??"").split(",").map(s=>s.trim()).filter(Boolean);

test("actual installed language choice and guide examples match the format-specific help",t=>{
  const {run,unchanged}=fixture(t);
  const top=run(["--help"]);
  const compare=run(["compare","--help"]);
  const inspect=run(["inspect","--help"]);
  const html=codes(compare,/HTML(?: interface)?: ([a-z, ]+)/);
  const text=codes(compare,/summary\/summary-md: ([a-z, ]+)/);
  const inspectLocales=codes(inspect,/Use --locale CODE for text(?: only| or Markdown): ([a-z, ]+)/);
  const hasGuide=top.includes("veyrost-review guide");
  let guideHelp="";
  if(hasGuide)guideHelp=run(["guide","--help"]);
  else run(["guide","--help"],2);
  const guide=codes(guideHelp,/--locale CODE[^\n]*?([a-z]{2}(?:, [a-z]{2})+)/);
  if(expectHtml!==undefined)assert.deepEqual(html,locales.slice(0,Number(expectHtml)));
  if(expectCompact!==undefined){
    const compact=locales.slice(0,Number(expectCompact));
    assert.deepEqual(guide,compact);
    assert.deepEqual(inspectLocales,compact);
    assert.deepEqual(text,compact);
  }
  const hasChooser=guideHelp.includes("--locales");
  if(expectChooser!==undefined)assert.equal(hasChooser,expectChooser==="1");
  if(hasChooser){
    const matrix=run(["guide","--locales"]);
    assert.match(matrix,/^VEYROST REVIEW — available language codes\n/);
    const rows=matrix.split("\n").filter(line=>/^[a-z]{2} \| /.test(line))
      .map(line=>line.split(" | "));
    const union=[...new Set([...guide,...html])];
    assert.deepEqual(rows.map(row=>row[0]),union);
    for(const [code,name,compact,web] of rows){
      assert.ok(name);
      assert.equal(compact,guide.includes(code)?"yes":"no");
      assert.equal(web,html.includes(code)?"yes":"no");
    }
    for(const [code,name] of [["zh","简体中文"],["hi","हिन्दी"],["ja","日本語"]]){
      if(union.includes(code))assert.ok(rows.find(row=>row[0]===code)[1].includes(name));
    }
    assert.doesNotMatch(matrix,/private-synthetic|before\.json|after\.json|fingerprint|digest/);
    run(["guide","--locales","--locale","en"],2);
  }else{
    // A documented old installation does not gain the new command by
    // reading this page; prove its unsupported feature rather than skip.
    run(["guide","--locales"],2);
  }
  for(const locale of locales){
    if(guide.includes(locale)){
      const output=run(["guide","--locale",locale]);
      assert.ok(output.includes(`veyrost-review inspect SNAPSHOT.json --locale ${locale}`));
      assert.ok(output.includes(`veyrost-review compare BEFORE.json AFTER.json --format summary --locale ${locale}`));
      assert.ok(output.includes(`veyrost-review compare BEFORE.json AFTER.json --format html --locale ${html.includes(locale)?locale:"en"}`));
      assert.doesNotMatch(output,/private-synthetic|\ufffd/);
    }else run(["guide","--locale",locale],2);
  }
  unchanged();
});

test("stored-artifact language selection and explicit English fallback agree with installed help",t=>{
  const {run,unchanged}=fixture(t);
  const compareHelp=run(["compare","--help"]);
  const inspectHelp=run(["inspect","--help"]);
  const html=codes(compareHelp,/HTML(?: interface)?: ([a-z, ]+)/);
  const inspect=codes(inspectHelp,/Use --locale CODE for text(?: only| or Markdown): ([a-z, ]+)/);
  const compare=["compare","before.json","after.json","--format","html"];
  // The examples focus on one added code and the explicit known English
  // default. Existing documentation smoke covers other saved report locales.
  if(html.includes("ja")){
    assert.match(run([...compare,"--locale","ja"]),/<html lang="ja"/);
  }else{
    run([...compare,"--locale","ja"],2);
    assert.match(run([...compare,"--locale","en"]),/<html lang="en"/);
  }
  const selected=["inspect","before.json"];
  if(inspect.includes("ja")){
    assert.match(run([...selected,"--locale","ja"]),/^VEYROST スナップショット\n/);
  }else{
    run([...selected,"--locale","ja"],2);
    assert.match(run(selected),/^VEYROST REVIEW SNAPSHOT\n/);
  }
  const canonical=["compare","before.json","after.json","--format","summary-json"];
  const before=run(canonical);
  assert.equal(JSON.parse(before).status,"pass");
  run([...canonical,"--locale","ja"],2);
  assert.equal(run(canonical),before);
  unchanged();
});
