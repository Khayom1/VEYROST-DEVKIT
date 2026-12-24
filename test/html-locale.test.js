import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { HTML_LOCALES, htmlDocumentLanguage, htmlText } from "../src/html-locale.js";
import { renderHtml } from "../src/html-report.js";
import { renderComparison, safeHtml } from "../src/review-render.js";

const cli = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const review = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));
const expectedContents = { en:"In this report", tg:"Дар ин гузориш", ru:"В этом отчёте", uz:"Ushbu hisobotda", tr:"Bu raporda", es:"En este informe", fr:"Dans ce rapport", de:"In diesem Bericht", pt:"Neste relatório", it:"In questo rapporto", id:"Dalam laporan ini", az:"Bu hesabatda", zh:"本报告内容", hi:"इस रिपोर्ट में", ja:"このレポートの内容" };
function run(status, bin, ...args) {
  const result = spawnSync(process.execPath, [bin, ...args], { encoding:"utf8", timeout:10000 });
  assert.ifError(result.error);
  assert.equal(result.status, status, result.stderr || result.stdout);
  return result;
}
function verifyInterface(html, locale, rawFinding, partial) {
  assert.ok(html.includes('<html lang="' + htmlDocumentLanguage(locale) + '">'));
  assert.ok(html.includes('id="report-contents" tabindex="-1">' + expectedContents[locale] + "</h2>"));
  assert.ok(html.includes('aria-label="' + safeHtml(htmlText(locale, "Report contents")) + '"'));
  assert.ok(html.includes('href="#report-contents">' + safeHtml(htmlText(locale, "Back to contents")) + '</a>'));
  assert.ok(html.includes('<legend>' + safeHtml(htmlText(locale, "Report colors")) + '</legend>'));
  assert.ok(html.includes(safeHtml(htmlText(locale, partial ? "INCOMPLETE" : "COMPLETE"))));
  assert.ok(html.includes(safeHtml(rawFinding.message)), "the actual finding message stays unchanged");
  assert.ok(html.includes(safeHtml(rawFinding.title)));
  if (locale !== "en") {
    assert.ok(html.includes('<span lang="en">' + safeHtml(rawFinding.message) + "</span>"), "English generated evidence has a language fallback");
    assert.ok(html.includes(safeHtml(htmlText(locale, "Raw findings, messages and identifiers remain in their original language."))));
  }
  assert.match(html, /Content-Security-Policy/);
  assert.doesNotMatch(html, /<script\b|<iframe\b|<img\b/i);
}

test("all fifteen selected HTML locales render complete and incomplete real CLI reports without changing saved evidence", (t) => {
  assert.deepEqual(HTML_LOCALES, Object.keys(expectedContents));
  assert.equal(htmlDocumentLanguage("az"),"az-Latn");
  assert.equal(htmlDocumentLanguage("uz"),"uz-Latn");
  assert.equal(htmlDocumentLanguage("zh"),"zh-Hans");
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "devkit-html-locale-"));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  const project = path.join(root,"project");
  const config = path.join(root,"config.json"), before = path.join(root,"before.json"), after = path.join(root,"after.json");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project,"README.md"), "# Ordinary workshop notes\n");
  fs.writeFileSync(config, JSON.stringify({maxFileBytes:128}));
  run(0,review,"snapshot",project,"--config",config,"--output",before);
  const source = JSON.parse(run(0,cli,project,"--config",config,"--format","json").stdout);
  assert.ok(source.findings.length > 0);
  assert.equal(renderHtml(source), renderHtml(source,"en"));
  for (const locale of HTML_LOCALES) {
    const html = run(0,cli,project,"--config",config,"--format","html","--locale",locale).stdout;
    verifyInterface(html,locale,source.findings[0],false);
    assert.ok(html.includes('<span class="score-value">' + source.summary.score + '/100</span>'));
  }
  fs.writeFileSync(path.join(project,"notes.md"),"Ordinary notes.\n".repeat(50));
  run(4,review,"snapshot",project,"--config",config,"--output",after);
  const partial = JSON.parse(run(4,cli,project,"--config",config,"--format","json").stdout);
  const comparison = JSON.parse(run(0,review,"compare",before,before,"--format","json").stdout);
  const partialComparison = JSON.parse(run(4,review,"compare",before,after,"--format","json").stdout);
  const beforeBytes = fs.readFileSync(before), afterBytes = fs.readFileSync(after);
  assert.equal(run(0,review,"compare",before,before,"--format","html").stdout,
    run(0,review,"compare",before,before,"--format","html","--locale","en").stdout);
  for (const locale of HTML_LOCALES) {
    const html = run(4,cli,project,"--config",config,"--format","html","--locale="+locale).stdout;
    verifyInterface(html,locale,partial.findings[0],true);
    assert.ok(html.includes(safeHtml(partial.coverage.issues[0].path)), "coverage paths are unchanged");
    const paired = run(0,review,"compare",before,before,"--format","html","--locale",locale).stdout;
    verifyInterface(paired,locale,comparison.persisting[0],false);
    const mixed = run(4,review,"compare",before,after,"--format","html","--locale="+locale).stdout;
    verifyInterface(mixed,locale,partialComparison.persisting[0],true);
    assert.ok(mixed.includes('AFTER_INCOMPLETE'));
    assert.ok(mixed.includes(safeHtml(htmlText(locale,"Before snapshot"))));
    assert.ok(mixed.includes(safeHtml(htmlText(locale,"After snapshot"))));
    assert.ok(mixed.includes(safeHtml(partial.coverage.issues[0].path)));
    // Exercise each translated static reason/status and change summary with the same benign saved result.
    for (const [status, reasons, comparable, delta] of [
      ["incompatible",["POLICY_MISMATCH","TOOL_VERSION_MISMATCH","CHECK_POLICY_MISMATCH"],false,0],
      ["incomplete",["BEFORE_INCOMPLETE","AFTER_INCOMPLETE"],false,0],
      ["fail",[],true,-1], ["pass",[],true,1], ["pass",[],true,2], ["pass",[],true,-2]
    ]) {
      const fixture = { ...comparison, status, reasons, comparable, score:{...comparison.score, delta, provisional:!comparable} };
      const rendered = renderComparison(fixture,"html",locale);
      assert.ok(rendered.includes('id="report-contents"'));
      for (const reason of reasons) assert.ok(rendered.includes(reason));
    }
  }
  assert.deepEqual(fs.readFileSync(before),beforeBytes);
  assert.deepEqual(fs.readFileSync(after),afterBytes);
  assert.deepEqual(JSON.parse(run(0,review,"compare",before,before,"--format","json").stdout), comparison);
});

test("locale is opt-in for HTML only, rejects invalid/duplicate values before writing output", (t) => {
  const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"devkit-locale-invalid-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const output=path.join(root,"report.html"), invalid="arbitrary-unsupported-locale";
  for (const args of [["--locale",invalid,"--format","html"],["--locale","tg","--format","json"], ["--locale","tg","--locale","ru","--format","html"],["--locale=","--format","html"]]) {
    const result=run(2,cli,root,"--output",output,...args);
    assert.equal(result.stdout,""); assert.ok(!result.stderr.includes(invalid)); assert.ok(!fs.existsSync(output));
  }
  for (const args of [["compare","a","b","--locale",invalid,"--format","html"],["compare","a","b","--locale=tg","--format","json"],["compare","a","b","--locale=tg","--locale=ru","--format","html"],["snapshot",root,"--locale=tg"],["inspect","a","--locale=tg"]]) {
    const result=run(2,review,...args,"--output",output);
    assert.equal(result.stdout,""); assert.ok(!result.stderr.includes(invalid)); assert.ok(!fs.existsSync(output));
  }
  assert.match(run(0,cli,"--help").stdout,/--locale.*en, tg, ru, uz, tr, es, fr, de, pt, it, id, az, zh, hi, ja/);
  assert.match(run(0,review,"compare","--help").stdout,/--locale.*en, tg, ru, uz, tr, es, fr, de, pt, it, id, az, zh, hi, ja/);
});
