import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const cli = path.join(root, "src", "review-cli.js");
const fixtures = path.join(root, "test", "fixtures", "review-docs");
const locales = ["en","tg","ru","uz","tr","es","fr","de","pt","it","id","az","zh","hi","ja"];
const additions = locales.slice(9);
const recent = locales.slice(12);
const chosen = process.env.VEYROST_LOCALIZED_DOCS_TEST_REVIEW_BIN;
if(chosen) assert.ok(path.isAbsolute(chosen),"use an absolute local installed launcher");
const expectedHtml = process.env.VEYROST_LOCALIZED_DOCS_EXPECT_HTML;
const expectedText = process.env.VEYROST_LOCALIZED_DOCS_EXPECT_TEXT;
assert.ok(expectedHtml===undefined||["9","12","15"].includes(expectedHtml));
assert.ok(expectedText===undefined||["0","9","12","15"].includes(expectedText));
const htmlLang = code => ({uz:"uz-Latn",az:"az-Latn",zh:"zh-Hans"}[code] ?? code);
const htmlBaseline = locale => additions.includes(locale) ? "en" : locale;
const baselineName = locale => additions.includes(locale) ? `review-${locale}-en.html` : `review-${locale}.html`;
const read = file => fs.readFileSync(path.join(root,file),"utf8");
const quick = read("docs/review-languages.md");
const selection = read("docs/report-selection.md");

const quickCommands = locale => [
  ["inspect","before.json"],
  ["inspect","after.json"],
  ["compare","before.json","after.json","--fail-on","high","--format","html","--locale",htmlBaseline(locale),"--output",baselineName(locale)],
  ["compare","before.json","after.json","--fail-on","high","--format","summary-json","--output",`summary-${locale}.json`]
];
const newHtml = locale => ["compare","before.json","after.json","--fail-on","high","--format","html","--locale",locale,"--output",`review-${locale}.html`];
const newText = locale => [
  ["inspect","before.json","--locale",locale],
  ["compare","before.json","after.json","--fail-on","high","--format","summary","--locale",locale],
  ["compare","before.json","after.json","--fail-on","high","--format","summary-md","--locale",locale]
];
const inspectMarkdown = locale => ["inspect","before.json","--format","markdown","--locale",locale,"--output",`inspection-${locale}.md`];
const selectionCommands = [
  ["inspect","before.json","--json"],
  ["compare","before.json","after.json","--format","summary"],
  ["compare","before.json","after.json","--format","summary-json"],
  ["compare","before.json","after.json","--format","html","--locale","tg","--output","review-tg.html"]
];
const commandText = commands => commands.map(args=>"veyrost-review "+args.join(" ")).join("\n");
const fences = (document,language) => [...document.matchAll(new RegExp("```"+language+"\\n([\\s\\S]*?)\\n```","g"))].map(match=>match[1]);

test("15-language documentation anchors and copyable saved-artifact commands stay aligned", () => {
  assert.ok(!quick.includes("\ufffd") && !selection.includes("\ufffd"));
  const [header,...sections] = quick.split(/^## ([a-z]{2})$/m);
  assert.deepEqual(sections.filter((_,i)=>i%2===0),locales);
  for(const [i,locale] of locales.entries()) {
    assert.ok(header.includes("](#"+locale+")"));
    const body = sections[2*i+1];
    const expected = [commandText(quickCommands(locale))];
    if (additions.includes(locale)) {
      expected.push(commandText([newHtml(locale)]),commandText(newText(locale)));
      assert.ok(body.includes("veyrost-review compare --help"));
      assert.ok(body.includes("veyrost-review inspect --help"));
      assert.ok(body.includes(baselineName(locale)));
      if(recent.includes(locale)){
        assert.ok(body.includes("veyrost-review guide --help"));
        assert.ok(body.includes(`veyrost-review guide --locale ${locale}`));
        assert.ok(body.includes("`--quiet-save`"));
      }
    }
    expected.push(commandText([inspectMarkdown(locale)]));
    assert.ok(body.includes("veyrost-review inspect --help"));
    assert.ok(body.includes("inspect before.json --json"));
    assert.ok(body.includes("`markdown`")&&body.includes("`--format`"));
    assert.ok(body.includes("`--format text`")&&body.includes("`--format json`"));
    assert.ok(body.includes("report-selection.md#optional-human-markdown-formats"));
    assert.ok(body.includes("exit-status-handoff.md"));
    assert.deepEqual(fences(body,"sh"),expected);
    assert.ok(body.includes("review-"+locale+".html"));
    assert.ok(body.includes("summary-"+locale+".json"));
    assert.ok(body.includes("review.md#capture-change-compare"));
  }
  assert.deepEqual(fences(selection,"sh"),[
    commandText(selectionCommands),
    commandText([["inspect","before.json","--format","text"],["inspect","before.json","--format","json"]]),
    commandText([["inspect","--help"],["compare","--help"]]),
    commandText([inspectMarkdown("tg"),["compare","before.json","after.json","--format","summary-md","--locale","tg","--output","comparison-tg.md"]]),
    "node --test test/review-docs-smoke.test.js\nnode --test test/review-inspect-md-docs.test.js"
  ]);
  assert.deepEqual([...selection.matchAll(/\(review-languages\.md#([a-z]{2})\)/g)].map(m=>m[1]),locales);
  assert.ok(header.includes("report-selection.md#the-decision-in-your-language"));
  assert.match(selection,/^## The decision in your language$/m);
  assert.match(selection,/^### Explicit one-snapshot output choices$/m);
  assert.ok(header.includes("report-selection.md#explicit-one-snapshot-output-choices"));
  assert.ok(read("docs/start-here.md").includes("report-selection.md#explicit-one-snapshot-output-choices"));
  assert.match(selection,/^### Optional human Markdown formats$/m);
  assert.match(read("docs/exit-status-handoff.md"),/^# Keep the result of a saved-artifact review$/m);
  assert.match(read("docs/review.md"),/^## Capture, change, compare$/m);
  assert.match(read("docs/privacy.md"),/^### Saved artifacts and terminal transcripts$/m);
  assert.ok(read("README.md").includes("docs/report-selection.md"));
  for(const name of ["docs/review.md","docs/cli-reference.md","docs/scoring.md"]) assert.ok(read(name).length);
  // The frozen examples deliberately contain only generic documentation
  // fixture evidence, not a real repository, file contents or secret matches.
  for(const name of ["before.json","after.json","incomplete.json"]) {
    const report=JSON.parse(fs.readFileSync(path.join(fixtures,name),"utf8")).report;
    assert.deepEqual(Object.keys(report).sort(),["checks","coverage","findings","generatedAt","schemaVersion","summary","tool","version"].sort());
    assert.ok(report.findings.every(finding=>!finding.ruleId.startsWith("SECRET")));
    assert.ok(report.findings.every(finding=>finding.location===null ||
      ["README.md",".gitignore"].includes(finding.location.file)));
  }
});

function setup(t,afterName) {
  const folder=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-docs-"));
  t.after(()=>fs.rmSync(folder,{recursive:true,force:true}));
  // No project or repository is created; use only frozen synthetic saved artifacts.
  fs.copyFileSync(path.join(fixtures,"before.json"),path.join(folder,"before.json"));
  fs.copyFileSync(path.join(fixtures,afterName),path.join(folder,"after.json"));
  const originals = Object.fromEntries(["before.json","after.json"].map(name=>[name,fs.readFileSync(path.join(folder,name))]));
  const guard=path.join(folder,"offline.cjs");
  fs.writeFileSync(guard,[
    'const fail = () => { throw new Error("No external network operations in docs smoke"); };',
    'require("node:net").Socket.prototype.connect = fail;',
    'for (const key of ["lookup","resolve","resolve4","resolve6","reverse"]) {',
    '  require("node:dns")[key] = fail; require("node:dns").promises[key] = fail;',
    '}',
    'require("node:dgram").createSocket = fail;',
    'globalThis.fetch = fail;'
  ].join("\n"));
  function run(args,expected=0) {
    // Never execute command strings extracted from Markdown. Only use the fixed
    // saved-artifact argv lists validated against the published examples above.
    assert.ok(["inspect","compare","guide","--help"].includes(args[0]));
    const env={...process.env,NODE_OPTIONS:[process.env.NODE_OPTIONS,"--require="+JSON.stringify(guard)].filter(Boolean).join(" ")};
    const r=spawnSync(chosen||process.execPath,chosen?args:[cli,...args],{
      cwd:folder,env,encoding:"utf8",timeout:15000
    });
    assert.ifError(r.error);
    assert.equal(r.signal,null);
    assert.equal(r.status,expected,r.stderr);
    if (expected!==2) assert.equal(r.stderr,"");
    return r;
  }
  function unchanged() {
    for(const [name,bytes] of Object.entries(originals)) {
      assert.deepEqual(fs.readFileSync(path.join(folder,name)),bytes);
    }
  }
  return { folder, run, unchanged };
}
function subset(actual,expected) {
  for(const [key,value] of Object.entries(expected)) {
    if(value && typeof value==="object" && !Array.isArray(value)) subset(actual[key],value);
    else assert.deepEqual(actual[key],value,key);
  }
}
function assertAggregate(document,incomplete,threshold) {
  assert.equal(document.kind,"veyrost-review-comparison-summary");
  assert.equal(document.schemaVersion,1);
  assert.equal(document.comparable,!incomplete);
  assert.equal(document.status,incomplete?"incomplete":"pass");
  assert.equal(document.exitCode,incomplete?4:0);
  assert.equal(document.failOn,threshold);
  assert.equal(document.gate.failedFindings,0);
  assert.equal(document.coverage.before.complete,true);
  assert.equal(document.coverage.after.complete,!incomplete);
  assert.equal(document.score.provisional,incomplete);
  assert.doesNotMatch(JSON.stringify(document),/README\.md|\.gitignore|fingerprint|digest|generatedAt|ruleId|before\.json|after\.json/i);
}

for(const incomplete of [false,true]) {
  test(`actual 15-guide quick-start commands preserve ${incomplete?"incomplete exit 4":"complete exit 0"} and canonical output`, t=>{
    const {folder,run,unchanged}=setup(t,incomplete?"incomplete.json":"after.json");
    const status=incomplete?4:0;
    let canonical;
    for(const locale of locales) {
      const [inspectBefore,inspectAfter,html,aggregate]=quickCommands(locale);
      assert.match(run(inspectBefore).stdout,/^Coverage: COMPLETE for the declared policy$/m);
      const inspected=run(inspectAfter,status).stdout;
      assert.match(inspected,incomplete?/^Coverage: INCOMPLETE$/m:/^Coverage: COMPLETE for the declared policy$/m);
      assert.equal(inspected.includes("[PROVISIONAL]"),incomplete);
      assert.doesNotMatch(inspected,/README\.md|\.gitignore|fingerprint|digest/);
      run(html,status);
      run(aggregate,status);
      const report=fs.readFileSync(path.join(folder,baselineName(locale)),"utf8");
      assert.ok(report.includes('<html lang="'+htmlLang(htmlBaseline(locale))+'"'));
      assert.ok(report.includes(incomplete?"INCOMPLETE":"PASS"));
      if(incomplete) assert.ok(report.includes("AFTER_INCOMPLETE"));
      const machine=fs.readFileSync(path.join(folder,`summary-${locale}.json`),"utf8");
      assertAggregate(JSON.parse(machine),incomplete,"high");
      if(canonical===undefined) canonical=machine;
      else assert.equal(machine,canonical);
    }
    // Conditional examples are valid only when that installed command's
    // actual help lists the corresponding format and locale.
    const compareHelp=run(["compare","--help"]).stdout;
    const inspectHelp=run(["inspect","--help"]).stdout;
    const codes=(help,pattern)=>(help.match(pattern)?.[1]??"").split(",").map(code=>code.trim()).filter(Boolean);
    const htmlCodes=codes(compareHelp,/HTML(?: interface)?: ([a-z, ]+)/);
    const textCodes=codes(compareHelp,/summary\/summary-md: ([a-z, ]+)/);
    const inspectCodes=codes(inspectHelp,/Use --locale CODE for text(?: only| or Markdown): ([a-z, ]+)/);
    if(expectedHtml!==undefined)assert.deepEqual(htmlCodes,locales.slice(0,Number(expectedHtml)));
    if(expectedText!==undefined){
      const expected=locales.slice(0,Number(expectedText));
      assert.deepEqual(textCodes,expected);
      assert.deepEqual(inspectCodes,expected);
    }
    const topHelp=run(["--help"]).stdout;
    const guideAvailable=topHelp.includes("veyrost-review guide");
    const guideCodes=guideAvailable?codes(run(["guide","--help"]).stdout,/--locale CODE[^\n]*?([a-z]{2}(?:, [a-z]{2})+)/):[];
    if(expectedText!==undefined){
      const expected=locales.slice(0,Number(expectedText));
      assert.deepEqual(guideCodes,expected);
    }
    for(const locale of recent){
      const supported=guideCodes.includes(locale);
      const guided=run(["guide","--locale",locale],supported?0:2);
      if(supported){
        assert.ok(guided.stdout.includes(`veyrost-review inspect SNAPSHOT.json --locale ${locale}`));
        assert.ok(guided.stdout.includes("--fail-on none"));
        assert.ok(!guided.stdout.includes("before.json:"));
      }else assert.equal(guided.stdout,"");
    }
    for(const locale of additions) {
      const supportsHtml=htmlCodes.includes(locale);
      const htmlArgv=newHtml(locale);
      const htmlResult=run(htmlArgv,supportsHtml?status:2);
      const file=path.join(folder,`review-${locale}.html`);
      if(supportsHtml) {
        const html=fs.readFileSync(file,"utf8");
        assert.ok(html.includes('<html lang="'+htmlLang(locale)+'"'));
        assert.ok(html.includes(incomplete?"INCOMPLETE":"PASS"));
      } else {
        assert.equal(htmlResult.stdout,"");
        assert.ok(!fs.existsSync(file));
      }
      for(const [i,args] of newText(locale).entries()) {
        const supported=(i===0?inspectCodes:textCodes).includes(locale);
        const result=run(args,supported?(i===0?0:status):2);
        if(supported) {
          assert.ok(result.stdout.includes(i===0?"(COMPLETE)":incomplete?"INCOMPLETE":"PASS"));
          assert.doesNotMatch(result.stdout,/README\.md|\.gitignore|fingerprint|digest/);
        } else assert.equal(result.stdout,"");
      }
    }
    assert.equal(run(["compare","before.json","after.json","--fail-on","high","--format","summary-json"],status).stdout,canonical);
    const refused=run(quickCommands("en")[3],2);
    assert.equal(refused.stdout,"");
    assert.match(refused.stderr,/never overwritten/i);
    assert.equal(fs.readFileSync(path.join(folder,"summary-en.json"),"utf8"),canonical);
    unchanged();
  });
}

test("selection-guide examples and both documented JSON excerpts match the frozen artifacts", t=>{
  const excerpts=fences(selection,"json").map(JSON.parse);
  assert.equal(excerpts.length,2);
  for(const incomplete of [false,true]) {
    const {folder,run,unchanged}=setup(t,incomplete?"incomplete.json":"after.json");
    const status=incomplete?4:0;
    const [inspect,compact,aggregate,html]=selectionCommands;
    const saved=JSON.parse(run(inspect).stdout);
    assert.equal(saved.coverage.complete,true);
    assert.equal(saved.score.provisional,false);
    assert.doesNotMatch(JSON.stringify(saved),/README\.md|\.gitignore|fingerprint|digest/);
    const text=run(compact,status).stdout;
    assert.match(text,new RegExp("Exit code: "+status));
    assert.doesNotMatch(text,/README\.md|\.gitignore|fingerprint|digest/);
    const machine=JSON.parse(run(aggregate,status).stdout);
    assertAggregate(machine,incomplete,"high");
    if (!incomplete) subset(machine,excerpts[0]);
    else {
      const disabled=JSON.parse(run([...aggregate,"--fail-on","none"],4).stdout);
      assertAggregate(disabled,true,"none");
      subset(disabled,excerpts[1]);
      assert.equal(disabled.coverage.after.filesRead,disabled.coverage.after.filesDiscovered);
      assert.equal(disabled.gate.failedFindings,0);
      assert.equal(disabled.score.provisional,true);
    }
    run(html,status);
    assert.match(fs.readFileSync(path.join(folder,"review-tg.html"),"utf8"),/<html lang="tg"/);
    unchanged();
  }
});
