import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {parseReviewArgs, reviewHelp, runReview} from "../src/review-cli.js";
import {renderReviewLocales} from "../src/review-languages.js";
import {REVIEW_LOCALES, isReviewLocale} from "../src/review-locale.js";
import {HTML_LOCALES, isHtmlLocale} from "../src/html-locale.js";

const root=fileURLToPath(new URL("../",import.meta.url));
const entry=path.join(root,"src","review-cli.js");

function accepts(args) {
  try { parseReviewArgs(args); return true; }
  catch { return false; }
}

test("the static locale chooser matches every actual installed format registry",()=>{
  const codes=[...new Set([...REVIEW_LOCALES,...HTML_LOCALES])];
  const text=renderReviewLocales();
  assert.ok(text.startsWith("VEYROST REVIEW — available language codes\n"));
  const rows=text.trimEnd().split("\n").filter(line=>/^[a-z]{2} \| /.test(line))
    .map(line=>line.split(" | "));
  assert.deepEqual(rows.map(row=>row[0]),codes);
  assert.equal(new Set(rows.map(row=>row[0])).size,rows.length);
  for (const [code,name,compact,html] of rows) {
    assert.ok(name.length>0);
    assert.equal(compact,isReviewLocale(code)?"yes":"no");
    assert.equal(html,isHtmlLocale(code)?"yes":"no");
    for (const args of [
      ["guide","--locale",code],
      ["inspect","fixture.json","--locale",code],
      ["inspect","fixture.json","--format","markdown","--locale",code],
      ["compare","before.json","after.json","--format","summary","--locale",code],
      ["compare","before.json","after.json","--format","summary-md","--locale",code]
    ]) assert.equal(accepts(args),compact==="yes",args.join(" "));
    assert.equal(accepts(["compare","before.json","after.json","--format","html","--locale",code]),html==="yes");
  }
  for (const [code,label] of [
    ["tg","Тоҷикӣ"],["ru","Русский"],["uz","O‘zbekcha"],
    ["tr","Türkçe"],["es","Español"],["fr","Français"],
    ["de","Deutsch"],["pt","Português"],["it","Italiano"],
    ["id","Bahasa Indonesia"],["az","Azərbaycanca"],
    ["zh","简体中文"],["hi","हिन्दी"],["ja","日本語"],
  ]) assert.ok(rows.find(row=>row[0]===code)?.[1].includes(label),code);
  assert.match(text,/JSON formats and detailed text\/Markdown reports do not take --locale/);
  assert.match(text,/select a supported code such as en explicitly/);
  assert.ok(reviewHelp("guide").includes("--locales"));
  assert.ok(reviewHelp(null).includes("--locales"));
});

test("locale chooser works without any filesystem operation and rejects conflicting intent first",t=>{
  const invalid=[
    ["guide","--locales=private-unexpected"],["guide","--locales","--locales"],
    ["guide","--locales","--locale","tg"],["guide","--locale=en","--locales"],
    ["guide","--locales","private-path"],
    ["guide","--locales","--output","private-output"],
    ["guide","--locales","--config","private-config"],
    ["guide","--locales","--json"],
    ["guide","--locales","--quiet-save"],
    ["inspect","private-path","--locales"],
    ["compare","private-path","private-path","--format","summary","--locales"],
    ["snapshot","private-path","--output","private-output","--locales"]
  ];
  const calls=[];
  const methods=["readFileSync","openSync","readSync","statSync","lstatSync","realpathSync",
    "accessSync","existsSync","readdirSync","writeFileSync","mkdirSync","renameSync","unlinkSync"];
  const mocks=methods.map(name=>t.mock.method(fs,name,()=>{
    calls.push(name);throw new Error("unexpected filesystem action");
  }));
  const invoke=args=>{
    let stdout="",stderr="";
    const status=runReview(args,{stdout:{write(v){stdout+=v;}},stderr:{write(v){stderr+=v;}}});
    return {status,stdout,stderr};
  };
  let success,help,errors;
  try {
    success=invoke(["guide","--locales"]);
    help=invoke(["guide","--locales","--help"]);
    errors=invalid.map(invoke);
  } finally {
    for(const mock of mocks)mock.mock.restore();
  }
  assert.deepEqual(calls,[]);
  assert.deepEqual(success,{status:0,stdout:renderReviewLocales(),stderr:""});
  assert.deepEqual(help,{status:0,stdout:reviewHelp("guide"),stderr:""});
  for (const result of errors) {
    assert.equal(result.status,2,result.stderr);
    assert.equal(result.stdout,"");
    assert.match(result.stderr,/^VEYROST REVIEW:/);
    assert.doesNotMatch(result.stderr,/private-(?:path|output|config|unexpected)/);
  }
});

test("actual chooser and an existing localized guide redirect as UTF-8 under a C locale",t=>{
  const directory=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-locales-"));
  t.after(()=>fs.rmSync(directory,{recursive:true,force:true}));
  const marker=path.join(directory,"veyrost.config.json");
  fs.writeFileSync(marker,"private-synthetic-not-a-config\n");
  const before=fs.readFileSync(marker);
  const output=path.join(directory,"locale-list.txt");
  const fd=fs.openSync(output,"wx");
  let result;
  try {
    result=spawnSync(process.execPath,[entry,"guide","--locales"],{
      cwd:directory, env:{...process.env,LC_ALL:"C",LANG:"C"},stdio:["ignore",fd,"pipe"],timeout:10000,
    });
  } finally { fs.closeSync(fd); }
  assert.ifError(result.error);
  assert.equal(result.status,0,result.stderr?.toString());
  assert.deepEqual(result.stderr,Buffer.alloc(0));
  assert.deepEqual(fs.readFileSync(output),Buffer.from(renderReviewLocales(),"utf8"));
  const oldGuide=spawnSync(process.execPath,[entry,"guide","--locale","ja"],{
    cwd:directory,env:{...process.env,LC_ALL:"C",LANG:"C"},encoding:"buffer",timeout:10000,
  });
  assert.ifError(oldGuide.error);
  assert.equal(oldGuide.status,0,oldGuide.stderr?.toString());
  const decoded=oldGuide.stdout.toString("utf8");
  assert.ok(decoded.startsWith("VEYROST REVIEW — ローカルコマンドガイド"));
  assert.deepEqual(Buffer.from(decoded,"utf8"),oldGuide.stdout);
  assert.deepEqual(fs.readFileSync(marker),before);
  assert.deepEqual(fs.readdirSync(directory).sort(),["locale-list.txt","veyrost.config.json"]);
});

test("English README links to guide help and documents the chooser without localized examples",()=>{
  const readme=fs.readFileSync(path.join(root,"README.md"),"utf8");
  assert.ok(readme.includes("veyrost-review guide --locales"));
  assert.ok(readme.includes("guide --help"));
  assert.doesNotMatch(readme,/[^\x00-\x7F\p{P}\p{S}]/u);
  assert.doesNotMatch(readme,/--locale\s+(?!en\b)(?:tg|ru|uz|tr|es|fr|de|pt|it|id|az|zh|hi|ja)\b/);
});
