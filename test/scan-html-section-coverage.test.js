import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { renderHtml } from "../src/html-report.js";
import { HTML_LOCALES, htmlText } from "../src/html-locale.js";
import { safeHtml } from "../src/review-render.js";

const cli=fileURLToPath(new URL("../src/cli.js",import.meta.url));
const labels={en:["incomplete coverage","unknown coverage"],tg:["фарогирии нопурра","фарогирии номаълум"],ru:["неполный охват","неизвестный охват"],uz:["qamrov to‘liq emas","qamrov noma’lum"],tr:["eksik kapsam","bilinmeyen kapsam"],es:["cobertura incompleta","cobertura desconocida"],fr:["couverture incomplète","couverture inconnue"],de:["unvollständige Abdeckung","unbekannte Abdeckung"],pt:["cobertura incompleta","cobertura desconhecida"],it:["copertura incompleta","copertura sconosciuta"],id:["cakupan tidak lengkap","cakupan tidak diketahui"],az:["əhatə natamamdır","əhatə naməlumdur"],zh:["覆盖不完整","覆盖范围未知"],hi:["अधूरा कवरेज","अज्ञात कवरेज"],ja:["対象範囲が不完全","対象範囲が不明"]};

function verifyContext(html,locale,state){
  for(const [id,key] of [["checks","Checks"],["findings","Findings"]]){
    const title=safeHtml(htmlText(locale,key));
    const qualifier=state?" ("+safeHtml(labels[locale][state==="incomplete"?0:1])+")":"";
    assert.ok(html.includes('<a href="#report-'+id+'">'+title+qualifier+'</a>'),locale+" has accurate context in the navigation link");
    const heading=state?title+' <small class="report-section-coverage" id="report-'+id+'-coverage">'+qualifier.trimStart()+"</small>":title;
    assert.ok(html.includes('<h2 id="report-'+id+'" tabindex="-1">'+heading+'</h2>'),locale+" retains a focusable heading with the coverage context");
  }
  if(state){
    assert.match(html,/<table aria-describedby="report-checks-coverage"><caption>/);
    assert.match(html,/<ul aria-describedby="report-findings-coverage">/);
  }else assert.doesNotMatch(html,/class="report-section-coverage"|aria-describedby="report-(?:checks|findings)-coverage"/);
}

test("scan HTML preserves incomplete or unknown coverage when navigating directly to checks and findings in all fifteen locales",(t)=>{
  const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"devkit-section-coverage-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const project=path.join(root,"project"),config=path.join(root,"budget.json");fs.mkdirSync(project);
  fs.writeFileSync(path.join(project,"README.md"),"# Ordinary workshop notes\n");
  fs.writeFileSync(config,JSON.stringify({maxFileBytes:128}));
  function run(status,...args){const r=spawnSync(process.execPath,[cli,project,"--config",config,...args],{encoding:"utf8",timeout:10000});assert.ifError(r.error);assert.equal(r.status,status,r.stderr||r.stdout);return r.stdout;}
  for(const locale of HTML_LOCALES){const html=run(0,"--format","html","--locale",locale);verifyContext(html,locale,null);}
  fs.writeFileSync(path.join(project,"notes.md"),"Ordinary notes.\n".repeat(40));
  const report=JSON.parse(run(4,"--format","json"));assert.equal(report.coverage.complete,false);assert.ok(report.findings.length>0);
  for(const locale of HTML_LOCALES){
    const html=run(4,"--format","html","--locale",locale);verifyContext(html,locale,"incomplete");
    for(const finding of report.findings)assert.ok(html.includes(safeHtml(finding.message)),"raw message unchanged");
    assert.ok(html.includes(safeHtml(report.coverage.issues[0].path)));
    const legacy={...report};delete legacy.coverage;
    const unknown=renderHtml(legacy,locale);verifyContext(unknown,locale,"unknown");
    assert.doesNotMatch(unknown,/href="#report-coverage"/);
  }
});
