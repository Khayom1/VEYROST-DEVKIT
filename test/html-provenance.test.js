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

const cli = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const labels = ["Tool version:", "Версияи абзор:", "Версия инструмента:", "Vosita versiyasi:",
  "Araç sürümü:", "Versión de la herramienta:", "Version de l’outil :", "Werkzeugversion:",
  "Versão da ferramenta:", "Versione dello strumento:", "Versi alat:", "Alətin versiyası:",
  "工具版本：", "टूल संस्करण:", "ツールのバージョン："];
const sample = {tool:"VEYROST-DEVKIT",generatedAt:"2026-12-28T16:10:00Z",
  version:"0.2.3-fixture", summary:{score:88,grade:"B",filesScanned:1,checksPassed:1,checksTotal:1,findings:0},
  checks:[],findings:[]};

test("HTML reports preserve evidence version across all installed interface locales", () => {
  for(const [index,locale] of HTML_LOCALES.entries()){
    const label=labels[index];
    assert.equal(htmlText(locale,"Tool version:"),label);
    const expected=safeHtml(label)+" <span class=\"report-tool-version\">0.2.3-fixture</span>";
    assert.ok(renderHtml(sample,locale).includes(expected));
    assert.ok(renderHtml({...sample,version:undefined},locale).includes(
      safeHtml(label)+" <span class=\"report-tool-version\">"+safeHtml(htmlText(locale,"not available"))+"</span>"));
  }
  const escaped=renderHtml({...sample,version:"<fixture>&"});
  assert.match(escaped, /report-tool-version">&lt;fixture&gt;&amp;<\/span>/);
});

test("real scanner HTML identifies the actual version without guessing metadata",t=>{
  const cwd=fs.mkdtempSync(path.join(os.tmpdir(),"veyrost-html-version-"));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  fs.mkdirSync(path.join(cwd,"project"));
  fs.writeFileSync(path.join(cwd,"project","README.md"),"# Local fixture\n");
  const run=(...args)=>{
    const r=spawnSync(process.execPath,[cli,...args],{cwd,encoding:"utf8",timeout:10000});
    assert.ifError(r.error);assert.equal(r.status,0,r.stderr);return r.stdout;
  };
  const version=run("--version").trim();
  const report=run("project","--format","html","--locale","tg");
  assert.ok(report.includes("Версияи абзор: <span class=\"report-tool-version\">"+version+"</span>"));
});
