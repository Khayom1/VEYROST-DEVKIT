import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { runReview } from "../src/review-cli.js";
import { safeMarkdown } from "../src/review-render.js";
import { createSnapshot, serializeSnapshot } from "../src/review-snapshot.js";

// Entirely synthetic stored documentation evidence; never inspect or create
// an actual project. Only existing snapshot and output interfaces are used.
const hash = value => createHash("sha256").update(value).digest("hex");
function stored({complete=true, debt=false, policy="ordinary-docs-policy"}={}) {
  const findings=debt?[{
    ruleId:"TEST001", severity:"medium", location:null,
    fingerprint:hash("ordinary-docs-test-item"),
  }]:[];
  return serializeSnapshot(createSnapshot({
    schemaVersion:2,tool:"VEYROST-DEVKIT",version:"0.3.0",generatedAt:"2026-12-15T15:00:00.000Z",
    summary:{score:debt?0:100,grade:debt?"F":"A",filesScanned:2,checksPassed:debt?0:1,
      checksTotal:1,findings:findings.length,severity:{critical:0,high:0,medium:findings.length,low:0,info:0}},
    checks:[{id:"tests",passed:!debt,points:debt?0:5,possible:5}],
    findings,
    coverage:{complete,limits:{maxFiles:2,maxFileBytes:1048576,maxTotalBytes:16777216,maxDirectories:5000,maxEntries:50000,
      maxDepth:32,maxFindings:1000,maxIssues:200,maxConfigBytes:65536},
      counts:{entriesVisited:2,directoriesVisited:1,filesDiscovered:2,filesRead:2,bytesRead:64,
        excludedEntries:0,symlinksSkipped:0,unsupportedFiles:0,binaryFiles:0,failedReads:0,findings:findings.length},
      issues:complete?[]:[{code:"MAX_FILES",path:"."}],policyFingerprint:hash(policy)}
  }));
}
const prefixes={
  tg:["Хулосаи тафтиши сабт","Хулосаи муқоиса","Рамзи анҷом: "],
  ru:["Сводка снимка","Сводка сравнения","Код завершения: "],
  uz:["Holat nusxasi xulosasi","Taqqoslash xulosasi","Chiqish kodi: "],
  tr:["Anlık görüntü özeti","Karşılaştırma özeti","Çıkış kodu: "],
  es:["Resumen de la instantánea","Resumen de la comparación","Código de salida: "],
  fr:["Résumé de l’instantané","Résumé de la comparaison","Code de sortie : "],
  de:["Zusammenfassung der Momentaufnahme","Vergleichszusammenfassung","Exitcode: "],
  pt:["Resumo do instantâneo","Resumo da comparação","Código de saída: "],
  it:["Riepilogo dell’istantanea","Riepilogo del confronto","Codice di uscita: "],
  id:["Ringkasan snapshot","Ringkasan perbandingan","Kode keluar: "],
  az:["Vəziyyət qeydinin xülasəsi","Müqayisə xülasəsi","Çıxış kodu: "],
  zh:["快照摘要","比较摘要","退出码：","。"],
  hi:["स्नैपशॉट सारांश","तुलना सारांश","निकास कोड: ","।"],
  ja:["スナップショットの概要","比較の概要","終了コード: ","。"],
};
function fixture(t){
  const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-localized-save-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const outputDir=path.join(root,"private-fixture destination Хатлон");
  fs.mkdirSync(outputDir);
  const documents={
    before:stored(),debt:stored({debt:true}),partial:stored({complete:false}),
    incompatible:stored({policy:"ordinary-other-docs-policy"}),
  };
  const inputs=Object.fromEntries(Object.entries(documents).map(([key,bytes])=>{
    const file=path.join(root,key+".json");fs.writeFileSync(file,bytes);return [key,file];
  }));
  const unchanged=()=>{
    for(const [key,file] of Object.entries(inputs))assert.equal(fs.readFileSync(file,"utf8"),documents[key]);
  };
  return {root,outputDir,inputs,unchanged};
}
function run(expected,args){
  let stdout="",stderr="";
  const status=runReview(args,{
    stdout:{write(value){stdout+=value;}},stderr:{write(value){stderr+=value;}},
  });
  assert.equal(status,expected,stderr||stdout);
  if(expected!==2)assert.equal(stderr,"");
  return {stdout,stderr};
}

test("localized compact save notices are path-free, keep exit status and report bytes in every locale",t=>{
  const {root,outputDir,inputs,unchanged}=fixture(t);
  const locales=["en",...Object.keys(prefixes)];
  const frozenCases=[
    {kind:"inspect",args:["inspect",inputs.before],status:0},
    {kind:"inspect",args:["inspect",inputs.partial],status:4},
    ...["summary","summary-md"].flatMap(format=>[
      [inputs.before,"medium",0],[inputs.debt,"medium",1],[inputs.debt,"none",0],
      [inputs.partial,"none",4],[inputs.incompatible,"none",4],
    ].map(([after,threshold,status])=>({kind:"compare",args:[
      "compare",inputs.before,after,"--fail-on",threshold,"--format",format
    ],status}))),
  ];
  for(const [index,{kind,args,status}] of frozenCases.entries()){
    for(const locale of locales){
      const localized=[...args,"--locale",locale], printed=run(status,localized).stdout;
      const file=path.join(outputDir,index+"-"+locale+".txt");
      const saved=run(status,[...localized,"--output",file]).stdout;
      assert.equal(fs.readFileSync(file,"utf8"),printed);
      if(locale==="en") {
        assert.equal(saved,(kind==="inspect"?"Inspection":"Review")+" written to "+file+"\n");
      } else {
        const [inspect,compare,code,end="."]=prefixes[locale];
        assert.ok(saved.startsWith(kind==="inspect"?inspect:compare));
        assert.ok(saved.endsWith(code+status+end+"\n"));
        assert.ok(!saved.includes(root) && !saved.includes(path.basename(outputDir)) && !saved.includes(path.basename(file)));
        assert.doesNotMatch(saved,/written to|<span|fingerprint|digest/);
        assert.equal(saved.trimEnd().split("\n").length,1);
      }
      // A refused overwrite never emits the save acknowledgment or alters
      // an existing artifact, even when its intended gate result was nonzero.
      const repeat=run(2,[...localized,"--output",file]);
      assert.equal(repeat.stdout,"");
      assert.match(repeat.stderr,/never overwritten/i);
      assert.equal(fs.readFileSync(file,"utf8"),printed);
    }
  }
  unchanged();
});

test("failed destinations and legacy/default detailed formats keep their existing output contract",t=>{
  const {root,outputDir,inputs,unchanged}=fixture(t);
  for(const [index,[kind,args]] of [
    ["Inspection",["inspect",inputs.before]],
    ["Inspection",["inspect",inputs.before,"--json"]],
    ...["summary","summary-md","summary-json","json","text","markdown","html"].map(format=>[
      "Review",["compare",inputs.before,inputs.before,"--format",format]
    ]),
    ["Review",["compare",inputs.before,inputs.before,"--format","html","--locale","tg"]],
  ].entries()){
    // A distinct absolute file is assigned for each legacy presentation.
    const file=path.join(outputDir,"legacy-"+index+".out");
    const body=run(0,args).stdout;
    const result=run(0,[...args,"--output",file]);
    assert.equal(result.stdout,kind+" written to "+file+"\n");
    assert.equal(fs.readFileSync(file,"utf8"),body);
  }
  for(const [locale] of Object.entries(prefixes)){
    for(const args of [["inspect",inputs.before,"--locale",locale],
      ["compare",inputs.before,inputs.before,"--format","summary-md","--locale",locale]]){
      const missing=path.join(root,"nonexistent-parent","never-written.txt");
      const result=run(2,[...args,"--output",missing]);
      assert.equal(result.stdout,"");
      assert.ok(result.stderr);
      assert.ok(!fs.existsSync(missing));
    }
  }
  unchanged();
});

function quietRun(expected,args){
  let writes=0,stderr="";
  const status=runReview([...args,"--quiet-save"],{
    stdout:{write(){writes+=1;}},stderr:{write(value){stderr+=value;}},
  });
  assert.equal(status,expected,stderr);
  assert.equal(writes,0,"quiet saved output must not invoke stdout at all");
  if(expected!==2)assert.equal(stderr,"");
  return stderr;
}

test("explicit quiet compact saves omit only acknowledgment in all locales and gate outcomes",t=>{
  const {root,outputDir,inputs,unchanged}=fixture(t);
  const locales=[undefined,"en",...Object.keys(prefixes)];
  const cases=[
    [0,["inspect",inputs.before]],[4,["inspect",inputs.partial]],
    ...["summary","summary-md"].flatMap(format=>[
      [inputs.before,"medium",0],[inputs.debt,"medium",1],[inputs.debt,"none",0],
      [inputs.partial,"none",4],[inputs.incompatible,"none",4],
    ].map(([after,threshold,status])=>[status,[
      "compare",inputs.before,after,"--fail-on",threshold,"--format",format
    ]])),
  ];
  for(const [index,[status,args]] of cases.entries()){
    for(const locale of locales){
      const localized=locale===undefined?args:[...args,"--locale",locale];
      const body=run(status,localized).stdout;
      const file=path.join(outputDir,`quiet-${index}-${locale??"default"}.txt`);
      const saved=[...localized,"-o",file];
      quietRun(status,saved);
      assert.equal(fs.readFileSync(file,"utf8"),body);
      // Failure diagnostics and no-overwrite semantics are identical.
      const normalFailure=run(2,saved);
      assert.equal(normalFailure.stdout,"");
      assert.ok(normalFailure.stderr);
      assert.equal(quietRun(2,saved),normalFailure.stderr);
      assert.equal(fs.readFileSync(file,"utf8"),body);
    }
  }
  // A selected missing input/parent still fails and produces no report.
  const absent=path.join(root,"missing-parent","never.txt");
  const missing=path.join(root,"missing-input.json");
  for(const args of [
    ["inspect",inputs.before,"--output",absent],
    ["inspect",missing,"--output",path.join(outputDir,"never.txt")],
    ["compare",inputs.before,missing,"--format","summary-md","--output",path.join(outputDir,"never.txt")],
  ]){
    const normalFailure=run(2,args);
    assert.ok(normalFailure.stderr);
    assert.equal(quietRun(2,args),normalFailure.stderr);
  }
  assert.ok(!fs.existsSync(absent));
  assert.ok(!fs.existsSync(path.join(outputDir,"never.txt")));
  // Simulate a failed local write without changing the writer or its scope.
  const writeTarget=path.join(outputDir,"failed-write.txt");
  const args=["inspect",inputs.before,"--output",writeTarget];
  const wrapper=t.mock.method(fs,"writeFileSync",()=>{throw new Error("fixture-write-failed");});
  try {
    const failure=run(2,args);
    assert.ok(failure.stderr);
    assert.equal(quietRun(2,args),failure.stderr);
  } finally { wrapper.mock.restore(); }
  assert.ok(!fs.existsSync(writeTarget));
  unchanged();
});

test("quiet save invalid combinations fail before any file operation",t=>{
  const inp="private-missing.json",out="private-never.txt";
  const invalid=[
    ["snapshot","private-project","--output",out,"--quiet-save"],
    ["guide","--quiet-save"],
    ["inspect",inp,"--quiet-save"],
    ["inspect",inp,"--json","--output",out,"--quiet-save"],
    ["inspect",inp,"--output",out,"--quiet-save=private-value"],
    ["inspect",inp,"--output",out,"--quiet-save","--quiet-save"],
    ["compare",inp,inp,"--format","summary","--quiet-save"],
    ...["text","terminal","json","summary-json","markdown","md","html"].map(format=>[
      "compare",inp,inp,"--format",format,"--output",out,"--quiet-save"
    ]),
    ["compare",inp,inp,"--json","--output",out,"--quiet-save"],
    ["compare",inp,inp,"--output",out,"--quiet-save"],
  ];
  const calls=[];
  const methods=["readFileSync","openSync","statSync","lstatSync","realpathSync","accessSync","existsSync","writeFileSync","mkdirSync"];
  const mocks=methods.map(name=>t.mock.method(fs,name,()=>{calls.push(name);throw new Error("unexpected file operation");}));
  const results=[];
  try {
    for(const args of invalid){
      let stdout="",stderr="";
      const status=runReview(args,{stdout:{write(value){stdout+=value;}},stderr:{write(value){stderr+=value;}}});
      results.push({status,stdout,stderr});
    }
  } finally { for(const mock of mocks)mock.mock.restore(); }
  assert.deepEqual(calls,[]);
  for(const {status,stdout,stderr} of results){
    assert.equal(status,2,stderr);
    assert.equal(stdout,"");
    assert.ok(stderr);
    assert.doesNotMatch(stderr,/private-missing|private-never|private-value|private-project/);
  }
});

test("compact inspection Markdown presents only existing localized summary fields",t=>{
  const {outputDir,inputs,unchanged}=fixture(t);
  const locales=[undefined,"en",...Object.keys(prefixes)];
  for(const [code,input] of [[0,inputs.before],[4,inputs.partial]]){
    const canonical=run(code,["inspect",input,"--json"]).stdout;
    for(const locale of locales){
      const args=["inspect",input,...(locale===undefined?[]:["--locale",locale])];
      const plain=run(code,args).stdout;
      const [title,...fields]=plain.trimEnd().split("\n");
      const caveat=fields.pop();
      assert.equal(fields.length,7);
      const expected=["# "+safeMarkdown(title),"",...fields.map(field=>"- "+safeMarkdown(field)),"",safeMarkdown(caveat),""].join("\n");
      const markdown=run(code,[...args,"--format","markdown"]).stdout;
      assert.equal(markdown,expected);
      assert.equal(run(code,[...args,"--format=markdown"]).stdout,expected);
      assert.equal(markdown.includes("\\[PROVISIONAL\\]"),code===4);
      assert.doesNotMatch(markdown,/private-fixture|ordinary-docs-policy|TEST001|fingerprint|digest|ruleId|location/);
      const file=path.join(outputDir,`markdown-${code}-${locale??"default"}.md`);
      const saved=run(code,[...args,"--format","markdown","--output",file]);
      assert.equal(fs.readFileSync(file,"utf8"),markdown);
      if(locale===undefined||locale==="en")assert.equal(saved.stdout,"Inspection written to "+file+"\n");
      else {
        assert.ok(saved.stdout.endsWith(prefixes[locale][2]+code+(prefixes[locale][3] ?? ".")+"\n"));
        assert.ok(!saved.stdout.includes(file));
      }
      const quiet=path.join(outputDir,`markdown-quiet-${code}-${locale??"default"}.md`);
      quietRun(code,[...args,"--format=markdown","--output",quiet]);
      assert.equal(fs.readFileSync(quiet,"utf8"),expected);
      const refused=quietRun(2,[...args,"--format","markdown","--output",quiet]);
      assert.match(refused,/never overwritten/i);
      assert.equal(fs.readFileSync(quiet,"utf8"),expected);
      const refusedNormal=run(2,[...args,"--format","markdown","--output",file]);
      assert.equal(refusedNormal.stdout,"");
      assert.equal(refusedNormal.stderr,refused);
      assert.equal(fs.readFileSync(file,"utf8"),expected);
      assert.equal(run(code,args).stdout,plain);
      assert.equal(run(code,["inspect",input,"--json"]).stdout,canonical);
    }
  }
  unchanged();
});

test("inspect Markdown incompatible or duplicate flags fail before any stored-artifact read or write",t=>{
  const inp="private-missing.json",out="private-never.md";
  const invalid=[
    // md is a supported alias, tested as a valid save in review-inspect-aliases.
    ...["svg","html","summary","summary-md","summary-json","private-unsupported"].map(format=>[
      "inspect",inp,"--format",format,"--output",out
    ]),
    ["inspect",inp,"--format","json","--json","--output",out],
    ["inspect",inp,"--json","--format=json","--output",out],
    ["inspect",inp,"--format","text","--json","--output",out],
    ["inspect",inp,"--format=text","--format=markdown","--output",out],
    ["inspect",inp,"--format=json","--locale=tg","--output",out],
    ["inspect",inp,"--format=json","--quiet-save","--output",out],
    ["inspect",inp,"--format","markdown","--json","--output",out],
    ["inspect",inp,"--json","--format=markdown","--output",out],
    ["inspect",inp,"--format","markdown","--format=markdown","--output",out],
    ["inspect",inp,"--format","markdown","--locale","private-locale","--output",out],
    ["inspect",inp,"--format","markdown","--locale=tg","--locale=ru","--output",out],
    ["inspect",inp,"--format","markdown","--quiet-save"],
    ["inspect",inp,"--format=","--output",out],
  ];
  const calls=[];
  const methods=["readFileSync","openSync","statSync","lstatSync","realpathSync","accessSync","existsSync","writeFileSync","mkdirSync"];
  const mocks=methods.map(name=>t.mock.method(fs,name,()=>{calls.push(name);throw new Error("unexpected file operation");}));
  const results=[];
  try {
    for(const args of invalid){
      let stdout="",stderr="";
      const status=runReview(args,{stdout:{write(value){stdout+=value;}},stderr:{write(value){stderr+=value;}}});
      results.push({status,stdout,stderr});
    }
  } finally {for(const mock of mocks)mock.mock.restore();}
  assert.deepEqual(calls,[]);
  for(const {status,stdout,stderr} of results){
    assert.equal(status,2,stderr);
    assert.equal(stdout,"");
    assert.ok(stderr);
    assert.doesNotMatch(stderr,/private-missing|private-never|private-unsupported|private-locale/);
  }
});

test("explicit inspect text/json selections preserve existing bytes, status, and compact save guards",t=>{
  const {outputDir,inputs,unchanged}=fixture(t);
  for (const [input,code] of [[inputs.before,0],[inputs.partial,4]]) {
    const base=["inspect",input];
    const machine=run(code,[...base,"--json"]).stdout;
    assert.equal(run(code,[...base,"--format","json"]).stdout,machine);
    assert.equal(run(code,[...base,"--format=json"]).stdout,machine);
    const jsonFile=path.join(outputDir,`explicit-json-${code}.json`);
    const saved=run(code,[...base,"--format=json","--output",jsonFile]);
    assert.equal(saved.stdout,`Inspection written to ${jsonFile}\n`);
    assert.equal(fs.readFileSync(jsonFile,"utf8"),machine);
    assert.match(run(2,[...base,"--format=json","--output",jsonFile]).stderr,/never overwritten/i);
    assert.equal(fs.readFileSync(jsonFile,"utf8"),machine);
    for (const locale of [undefined,"en",...Object.keys(prefixes)]) {
      const original=locale===undefined?base:[...base,"--locale",locale];
      const expected=run(code,original).stdout;
      assert.equal(run(code,[...original,"--format","text"]).stdout,expected);
      assert.equal(run(code,[...original,"--format=text"]).stdout,expected);
      const file=path.join(outputDir,`explicit-text-${code}-${locale??"default"}.txt`);
      const notice=run(code,[...original,"--format=text","--output",file]).stdout;
      assert.equal(fs.readFileSync(file,"utf8"),expected);
      if (locale===undefined || locale==="en") {
        assert.equal(notice,`Inspection written to ${file}\n`);
      } else {
        const [start,,exit,suffix="."]=prefixes[locale];
        assert.ok(notice.startsWith(start));
        assert.ok(notice.endsWith(exit+code+suffix+"\n"));
        assert.ok(!notice.includes(file));
      }
      const blocked=run(2,[...original,"--format=text","--output",file,"--quiet-save"]);
      assert.equal(blocked.stdout,"");
      assert.match(blocked.stderr,/never overwritten/i);
      assert.equal(fs.readFileSync(file,"utf8"),expected);
      const quiet=path.join(outputDir,`explicit-text-quiet-${code}-${locale??"default"}.txt`);
      assert.equal(run(code,[...original,"--format=text","--output",quiet,"--quiet-save"]).stdout,"");
      assert.equal(fs.readFileSync(quiet,"utf8"),expected);
    }
  }
  unchanged();
});
