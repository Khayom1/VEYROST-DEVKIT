import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { runReview } from "../src/review-cli.js";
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
        const [inspect,compare,code]=prefixes[locale];
        assert.ok(saved.startsWith(kind==="inspect"?inspect:compare));
        assert.ok(saved.endsWith(code+status+".\n"));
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
