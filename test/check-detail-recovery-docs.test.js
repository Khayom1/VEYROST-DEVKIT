import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {formatTerminal} from "../src/report.js";
import {renderMarkdown} from "../src/markdown-report.js";
import {renderHtml} from "../src/html-report.js";
import {HTML_LOCALES,htmlText} from "../src/html-locale.js";

const guide=fs.readFileSync(new URL("../docs/report-selection.md",import.meta.url),"utf8");
const label="Recorded check details are unavailable; recapture before relying on the checks.";
test("guide preserves recorded counts and explains current and old renderers",()=>{
  const section=guide.split("Newer terminal and Markdown scan reports add the recovery instruction")[1]
    .split("These numbers are observations")[0].replace(/\s+/g," ");
  for(const phrase of [label,"selected interface language","genuinely recorded zero-check list",
    "actual recorded finding recommendations remain visible","Older renderers",
    "Retain the original local JSON","not a new scan, a comparison decision, or an independent browser test"])
    assert.ok(section.includes(phrase),phrase);
});
test("version-aware check recovery keeps genuine zero and original summary",()=>{
  const terminalNew=String(formatTerminal).includes(label),mdNew=String(renderMarkdown).includes(label),
    htmlNew=String(renderHtml).includes(label);
  if(process.env.VEYROST_CHECK_RECOVERY_EXPECT!==undefined){
    const modern=process.env.VEYROST_CHECK_RECOVERY_EXPECT==="1";
    assert.deepEqual([terminalNew,mdNew,htmlNew],[modern,modern,modern]);
  }
  const base={tool:"VEYROST-DEVKIT",summary:{score:80,grade:"B",filesScanned:0,checksPassed:1,checksTotal:1,findings:0},checks:[],findings:[],
    coverage:{complete:true,counts:{filesRead:0,filesDiscovered:0,bytesRead:0},issues:[]}};
  for(const report of [base,{...base,summary:{...base.summary,checksPassed:0,checksTotal:0}}]){
    const absent=report.summary.checksTotal>0,before=JSON.stringify(report);
    const text=formatTerminal(report),md=renderMarkdown(report);
    assert.equal(text.includes(label),terminalNew&&absent);
    assert.equal(md.includes(label),mdNew&&absent);
    if(mdNew&&absent)assert.doesNotMatch(md,/Keep checks passing/);
    for(const locale of HTML_LOCALES){
      const html=renderHtml(report,locale);
      assert.equal(html.includes('class="check-recovery"'),htmlNew&&absent,locale);
      if(htmlNew&&absent)assert.ok(html.includes(htmlText(locale,label)),locale);
    }
    assert.equal(JSON.stringify(report),before);
  }
});
