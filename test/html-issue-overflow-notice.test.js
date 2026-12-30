import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { HTML_LOCALES, htmlText } from "../src/html-locale.js";
import { renderHtml } from "../src/html-report.js";
import { renderComparison, coverageIssueLimitNotice, safeHtml } from "../src/review-render.js";

const scanner = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const review = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));
test("HTML explains retained coverage overflow only in the affected capture, in every supported locale", t => {
  const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "devkit-html-overflow-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const project=path.join(root,"project");
  fs.mkdirSync(project);
  const config=path.join(root,"config.json");
  fs.writeFileSync(config,JSON.stringify({maxIssues:2,maxFileBytes:128,failOn:"none"}));
  const run=(cli,...args)=>{
    const result=spawnSync(process.execPath,[cli,...args],{encoding:"utf8",timeout:10000});
    assert.ifError(result.error);
    assert.equal(result.status,4,result.stderr);
    return result.stdout;
  };
  const capture=name=>{
    const artifact=path.join(root,name+".json");
    const report=JSON.parse(run(scanner,project,"--config",config,"--json"));
    run(review,"snapshot",project,"--config",config,"--output",artifact);
    return {report,artifact};
  };
  for (const name of ["first","second"])
    fs.writeFileSync(path.join(project,name+".txt"),"ordinary oversized note\n".repeat(20));
  const atCap=capture("at-cap");
  fs.writeFileSync(path.join(project,"third.txt"),"ordinary oversized note\n".repeat(20));
  const overflow=capture("overflow");
  const beforeBytes=fs.readFileSync(atCap.artifact),afterBytes=fs.readFileSync(overflow.artifact);
  const result=JSON.parse(run(review,"compare",atCap.artifact,overflow.artifact,"--json","--fail-on","none"));
  assert.equal(result.exitCode,4);
  const original=JSON.stringify(result);
  const key=coverageIssueLimitNotice(overflow.report.coverage);
  assert.match(key,/MAX_ISSUES replaces the last issue slot/);
  assert.equal(coverageIssueLimitNotice(atCap.report.coverage),null);
  for (const locale of HTML_LOCALES) {
    const translation=htmlText(locale,key);
    assert.match(translation,/MAX_ISSUES/);
    if(locale!=="en") assert.notEqual(translation,key);
    const markup='<p class="coverage-issue-limit">'+safeHtml(translation)+"</p>";
    assert.ok(!renderHtml(atCap.report,locale).includes(markup));
    const scanHtml=renderHtml(overflow.report,locale);
    assert.ok(scanHtml.includes(markup));
    assert.match(scanHtml,/MAX_ISSUES: \./);
    const html=renderComparison(result,"html",locale);
    for (const [side, label] of [["before", "Before snapshot"], ["after", "After snapshot"]]) {
      const id = "report-coverage-" + side;
      const translated = safeHtml(htmlText(locale, label));
      assert.ok(html.includes('<a href="#' + id + '">' + translated + '</a>'));
      assert.ok(html.includes('<h3 id="' + id + '" tabindex="-1">' + translated + '</h3>'));
      assert.equal(html.split('id="' + id + '"').length, 2);
    }
    const sections=html.split('<div class="snapshot-coverage">');
    assert.equal(sections.length,3);
    assert.ok(!sections[1].includes(markup));
    assert.ok(sections[2].includes(markup));
    assert.match(sections[2],/MAX_ISSUES \./);
    assert.equal(html.split('class="coverage-issue-limit"').length,2);
  }
  // Render actual CLI entry points as well as the localized renderer.
  assert.match(run(scanner,project,"--config",config,"--format","html","--locale","tg"),/class="coverage-issue-limit"/);
  assert.match(run(review,"compare",atCap.artifact,overflow.artifact,"--format","html","--locale","tg","--fail-on","none"),/class="coverage-issue-limit"/);
  assert.equal(JSON.stringify(result),original);
  assert.deepEqual(fs.readFileSync(atCap.artifact),beforeBytes);
  assert.deepEqual(fs.readFileSync(overflow.artifact),afterBytes);
});
